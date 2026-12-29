import mongoose from 'mongoose';
import type { Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { createAuth } from './auth/better-auth.js';
import { createApp } from './app.js';
import { ListingModel } from './models/listing.js';
import { UploadModel } from './models/upload.js';
import { createListingSearchRepository } from './services/search/listing-search.js';
import { ListingCache } from './services/cache/listing-cache.js';
import type { ImageStorageProvider } from './services/uploads/cloudinary.js';
import { runUploadCleanup } from './services/uploads/cleanup.js';

let mongod: MongoMemoryServer;
let db: Db;
const deletedAssets: string[] = [];

const mockStorage: ImageStorageProvider = {
  isConfigured: () => true,
  buildDeliveryUrl: (publicId) => `https://res.cloudinary.com/demo/image/upload/f_webp/${publicId}`,
  signUpload: ({ uploadId, ownerId, purpose }) => ({
    uploadId,
    cloudName: 'demo',
    apiKey: 'demo-key',
    timestamp: Math.floor(Date.now() / 1000),
    signature: 'signed',
    publicId: `bookloop/${purpose}/${ownerId}/mock-${uploadId}`,
    folder: `bookloop/${purpose}/${ownerId}`,
    uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    maxBytes: 5 * 1024 * 1024,
  }),
  verifyAsset: async (publicId) => ({
    publicId,
    url: `https://res.cloudinary.com/demo/image/upload/f_webp/${publicId}`,
    mimeType: 'image/webp',
    bytes: 120_000,
    width: 800,
    height: 1000,
  }),
  deleteAsset: async (publicId) => {
    deletedAssets.push(publicId);
  },
};

function buildApp() {
  const env = parseEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    CLIENT_URL: 'http://localhost:5173',
    BETTER_AUTH_URL: 'http://localhost:4000',
    BETTER_AUTH_SECRET: 'test-secret-with-at-least-32-random-chars-1234',
    MONGODB_URI: mongod.getUri('bookloop-listings-test'),
    ALLOWED_EMAIL_DOMAINS: 'geu.ac.in',
    SEARCH_BACKEND: 'fallback',
    LOG_LEVEL: 'silent',
  });
  const logger = createLogger('silent');
  const auth = createAuth({
    db,
    env,
    logger,
    requireEmailVerification: false,
    emailDispatcher: { enqueue: async () => {}, close: async () => {} },
  });

  return createApp({
    env,
    logger,
    auth,
    db,
    storage: mockStorage,
    searchRepo: createListingSearchRepository('fallback'),
    listingCache: new ListingCache(),
    readinessChecks: { checkMongo: async () => true, checkRedis: async () => true },
  });
}

describe('Listings, upload ownership, visibility gating, and reserved lock', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri('bookloop-listings-test'));
    db = mongoose.connection.db as unknown as Db;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod?.stop();
  });

  it('enforces upload ownership, logged-out redaction, idempotency, save, and reserved lock', async () => {
    const app = buildApp();
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Seller A', email: 'sellera@geu.ac.in', password: 'strong-password-123' });
    await agentB
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Buyer B', email: 'buyerb@geu.ac.in', password: 'strong-password-123' });

    // 1. User A signs & confirms upload
    const signRes = await agentA
      .post('/api/v1/uploads/sign')
      .set('Origin', 'http://localhost:5173')
      .send({ purpose: 'listing', mimeType: 'image/jpeg', bytes: 120_000 });
    expect(signRes.status).toBe(201);
    const uploadId: string = signRes.body.data.uploadId;

    // User B CANNOT confirm or delete User A's upload
    expect(
      (
        await agentB
          .post('/api/v1/uploads/confirm')
          .set('Origin', 'http://localhost:5173')
          .send({ uploadId })
      ).status,
    ).toBe(403);
    expect(
      (await agentB.delete(`/api/v1/uploads/${uploadId}`).set('Origin', 'http://localhost:5173'))
        .status,
    ).toBe(403);

    const confirmRes = await agentA
      .post('/api/v1/uploads/confirm')
      .set('Origin', 'http://localhost:5173')
      .send({ uploadId });
    expect(confirmRes.status).toBe(200);

    // 2. Arbitrary raw URLs rejected
    const rawUrlRes = await agentA
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .send({
        title: 'Bad Listing',
        author: 'Nobody',
        subject: 'Computer Science',
        description: 'Testing raw photos rejection.',
        condition: 'good',
        originalPricePaise: 50000,
        askingPricePaise: 30000,
        type: 'sell',
        photos: ['https://evil.example/pic.jpg'],
      });
    expect(rawUrlRes.status).toBe(400);

    // 3. User B CANNOT attach User A's uploadId
    const stealUploadRes = await agentB
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .send({
        title: 'Stolen Photo',
        author: 'Nobody',
        subject: 'Computer Science',
        description: 'Trying to steal another user upload.',
        condition: 'good',
        originalPricePaise: 50000,
        askingPricePaise: 30000,
        type: 'sell',
        uploadIds: [uploadId],
      });
    expect(stealUploadRes.status).toBe(403);

    // 4. Create listing with Idempotency-Key and NO publicationYear -> llmStatus skipped
    const body = {
      title: 'Operating System Concepts',
      author: 'Silberschatz',
      subject: 'Computer Science',
      description: 'Light pencil notes in chapters 2 and 4.',
      condition: 'good',
      originalPricePaise: 80000,
      askingPricePaise: 38000,
      type: 'both',
      meetupArea: 'Main Library Steps',
      uploadIds: [uploadId],
    };
    const create1 = await agentA
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .set('Idempotency-Key', 'idem-listing-1')
      .send(body);
    expect(create1.status).toBe(201);
    expect(create1.body.data.aiPriceAssessment.llmStatus).toBe('skipped');
    const listingId: string = create1.body.data.id;

    // Duplicate retry returns same listing (no duplicate created)
    const create2 = await agentA
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .set('Idempotency-Key', 'idem-listing-1')
      .send(body);
    expect(create2.status).toBe(201);
    expect(create2.body.data.id).toBe(listingId);
    expect(await ListingModel.countDocuments({})).toBe(1);

    // 5. Logged-out visitor sees book details, NEVER seller profile or meetupArea
    const anonList = await request(app).get('/api/v1/listings?q=Operating');
    expect(anonList.status).toBe(200);
    expect(anonList.body.data.items).toHaveLength(1);
    expect(anonList.body.data.items[0].seller).toBeUndefined();
    expect(anonList.body.data.items[0].sellerId).toBeUndefined();
    expect(anonList.body.data.items[0].meetupArea).toBeUndefined();

    const anonDetail = await request(app).get(`/api/v1/listings/${listingId}`);
    expect(anonDetail.status).toBe(200);
    expect(anonDetail.body.data.seller).toBeUndefined();
    expect(anonDetail.body.data.meetupArea).toBeUndefined();

    // Logged-out seller listing endpoint returns 401
    expect((await request(app).get(`/api/v1/listings/by-seller/any-id`)).status).toBe(401);

    // 6. Logged-in Buyer B sees seller public profile (NO email!) and meetupArea
    const authDetail = await agentB.get(`/api/v1/listings/${listingId}`);
    expect(authDetail.status).toBe(200);
    expect(authDetail.body.data.seller.name).toBe('Seller A');
    expect(authDetail.body.data.seller.email).toBeUndefined();
    expect(authDetail.body.data.meetupArea).toBe('Main Library Steps');

    // 7. Save / unsave works and increments savedCount
    expect(
      (
        await agentB
          .post(`/api/v1/listings/${listingId}/save`)
          .set('Origin', 'http://localhost:5173')
      ).status,
    ).toBe(200);
    const savedList = await agentB.get('/api/v1/listings/saved');
    expect(savedList.body.data.items).toHaveLength(1);
    expect(savedList.body.data.items[0].savedCount).toBe(1);

    // 8. User B cannot edit or delete User A's listing
    expect(
      (
        await agentB
          .patch(`/api/v1/listings/${listingId}`)
          .set('Origin', 'http://localhost:5173')
          .send({ askingPricePaise: 100 })
      ).status,
    ).toBe(403);
    expect(
      (await agentB.delete(`/api/v1/listings/${listingId}`).set('Origin', 'http://localhost:5173'))
        .status,
    ).toBe(403);

    // 9. Reserved lock blocks price/type edits & direct owner delete (409), allows safe description fix
    await ListingModel.updateOne({ _id: listingId }, { $set: { status: 'reserved' } });
    const lockPrice = await agentA
      .patch(`/api/v1/listings/${listingId}`)
      .set('Origin', 'http://localhost:5173')
      .send({ askingPricePaise: 45000 });
    expect(lockPrice.status).toBe(409);
    expect(lockPrice.body.error.code).toBe('LISTING_RESERVED');

    const lockType = await agentA
      .patch(`/api/v1/listings/${listingId}`)
      .set('Origin', 'http://localhost:5173')
      .send({ type: 'sell' });
    expect(lockType.status).toBe(409);

    const safeDescEdit = await agentA
      .patch(`/api/v1/listings/${listingId}`)
      .set('Origin', 'http://localhost:5173')
      .send({ description: 'Updated typo in condition description text.' });
    expect(safeDescEdit.status).toBe(200);

    const lockDelete = await agentA
      .delete(`/api/v1/listings/${listingId}`)
      .set('Origin', 'http://localhost:5173');
    expect(lockDelete.status).toBe(409);

    // 10. DELETE /uploads/:id rejects attached uploads (409 UPLOAD_ATTACHED)
    const delAttachedUpload = await agentA
      .delete(`/api/v1/uploads/${uploadId}`)
      .set('Origin', 'http://localhost:5173');
    expect(delAttachedUpload.status).toBe(409);
    expect(delAttachedUpload.body.error.code).toBe('UPLOAD_ATTACHED');
    expect(deletedAssets).toHaveLength(0);

    // Release back to available -> owner delete succeeds
    await ListingModel.updateOne({ _id: listingId }, { $set: { status: 'available' } });
    expect(
      (await agentA.delete(`/api/v1/listings/${listingId}`).set('Origin', 'http://localhost:5173'))
        .status,
    ).toBe(200);

    // 11. Failed POST releases idempotency claim so a retry with the SAME key succeeds
    const failRetryKey = 'idem-retry-after-fail';
    const failedCreate = await agentA
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .set('Idempotency-Key', failRetryKey)
      .send({ ...body, uploadIds: ['000000000000000000000001'] });
    expect(failedCreate.status).toBe(400);

    const retryOk = await agentA
      .post('/api/v1/listings')
      .set('Origin', 'http://localhost:5173')
      .set('Idempotency-Key', failRetryKey)
      .send({ ...body, title: 'Recovered Retry Book', uploadIds: [] });
    expect(retryOk.status).toBe(201);

    // 12. Concurrent idempotency requests create EXACTLY ONE listing
    const countBeforeIdem = await ListingModel.countDocuments({});
    const [idemR1, idemR2] = await Promise.all([
      agentA
        .post('/api/v1/listings')
        .set('Origin', 'http://localhost:5173')
        .set('Idempotency-Key', 'idem-concurrent-key')
        .send({ ...body, title: 'Concurrent Idem Book', uploadIds: [] }),
      agentA
        .post('/api/v1/listings')
        .set('Origin', 'http://localhost:5173')
        .set('Idempotency-Key', 'idem-concurrent-key')
        .send({ ...body, title: 'Concurrent Idem Book', uploadIds: [] }),
    ]);
    const idemStatuses = [idemR1.status, idemR2.status].sort((a, b) => a - b);
    expect(idemStatuses[0]).toBe(201);
    expect([201, 409]).toContain(idemStatuses[1]);
    expect(await ListingModel.countDocuments({})).toBe(countBeforeIdem + 1);

    // 13. Concurrent upload attach: two listings racing for the SAME uploadId -> only ONE wins
    const sharedSign = await agentA
      .post('/api/v1/uploads/sign')
      .set('Origin', 'http://localhost:5173')
      .send({ purpose: 'listing', mimeType: 'image/webp', bytes: 80_000 });
    const sharedUploadId: string = sharedSign.body.data.uploadId;
    await agentA
      .post('/api/v1/uploads/confirm')
      .set('Origin', 'http://localhost:5173')
      .send({ uploadId: sharedUploadId });

    const countBeforeRace = await ListingModel.countDocuments({});
    const [race1, race2] = await Promise.all([
      agentA
        .post('/api/v1/listings')
        .set('Origin', 'http://localhost:5173')
        .set('Idempotency-Key', 'race-key-1')
        .send({ ...body, title: 'Race Listing 1', uploadIds: [sharedUploadId] }),
      agentA
        .post('/api/v1/listings')
        .set('Origin', 'http://localhost:5173')
        .set('Idempotency-Key', 'race-key-2')
        .send({ ...body, title: 'Race Listing 2', uploadIds: [sharedUploadId] }),
    ]);
    const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
    expect(raceStatuses).toEqual([201, 409]);
    expect(await ListingModel.countDocuments({})).toBe(countBeforeRace + 1);

    // 14. Cleanup sweep purges expired pending & unpurged deleted uploads (e.g. account deletion)
    const expiredPending = await UploadModel.create({
      ownerId: 'cleanup-user',
      publicId: 'bookloop/listing/cleanup-user/expired-1',
      url: null,
      mimeType: 'image/jpeg',
      bytes: 1000,
      purpose: 'listing',
      status: 'pending',
      expiresAt: new Date(Date.now() - 60_000),
      purgedAt: null,
    });
    const unpurgedDeleted = await UploadModel.create({
      ownerId: 'cleanup-user',
      publicId: 'bookloop/listing/cleanup-user/deleted-1',
      url: null,
      mimeType: 'image/jpeg',
      bytes: 1000,
      purpose: 'listing',
      status: 'deleted',
      expiresAt: null,
      purgedAt: null,
    });

    deletedAssets.length = 0;
    const summary = await runUploadCleanup(mockStorage, createLogger('silent'));
    expect(summary.purged).toBe(2);
    expect(deletedAssets).toContain(expiredPending.publicId);
    expect(deletedAssets).toContain(unpurgedDeleted.publicId);
    expect((await UploadModel.findById(expiredPending._id))?.purgedAt).toBeTruthy();
    expect((await UploadModel.findById(unpurgedDeleted._id))?.purgedAt).toBeTruthy();
  });
});
