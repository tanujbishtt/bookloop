# BookLoop Progress

Read this file at the start of every session. Keep it updated as work finishes.

## Current Phase
- **Phase 3: Listings, Signed Photos & Search** (`phase-3-listings-search`) — complete, PR opened for review.
- **Next:** **Phase 4: Requests, Status Flow & Notifications** (`phase-4-requests`) — awaiting Phase 3 merge & approval.

## Finished Work
- **Phase 3: Listings, Signed Photo Uploads & Search**
  - Pinned `cloudinary@2.12.0` (published `2026-12-15`); shared listing/upload/search Zod schemas (`shared/src/listing.ts`).
  - Mongoose models & indexes: `uploads`, `listings`, `savedListings`, `idempotencyKeys` (24h TTL).
  - Signed Cloudinary upload provider (`server/src/services/uploads/cloudinary.ts`, timeout + circuit breaker, WebP + EXIF strip, owner-scoped `publicId`) + `/api/v1/uploads` (`sign`, `confirm`, `delete`).
  - `ListingSearchRepository` (`AtlasListingSearch` pure `$search` pipeline builder + `RegexFallbackListingSearch` dev/CI adapter blocked in prod) + versioned Redis `ListingCache` (O(1) invalidation).
  - `/api/v1/listings`: `GET /`, `/popular`, `/mine`, `/saved`, `/by-seller/:sellerId` (auth required), `/:id` (logged-out omits seller & `meetupArea`), `POST /` (`Idempotency-Key`, verified `uploadIds[]` only), `PATCH /:id` (blocks price/type edits while `reserved` with `409`), `DELETE /:id` (blocks `reserved` with `409`), save/unsave toggle, Express HTML OG meta injection on `GET /books/:id`.
  - Updated `DELETE /api/v1/users/me` to soft-delete open listings & expire pending uploads via injected `db` handle.
  - Client (code-split): `/books`, `/books/:id` (optimistic save with rollback, login-gated seller & `meetupArea`), `/sell` & `/books/:id/edit`, `/my-listings`, `/saved`, `/users/:id` (auth required), updated landing links.
  - Verified: `format:check`, `lint`, `typecheck`, **48/48 tests**, `build`, and browser checks at `360px`, `768px`, and `1440px`.
  - Applied all 8 PR #3 review fixes: numeric `searchScore` relevance cursor pagination, atomic `in_progress`/`completed` idempotency claims (with rollback on error), atomic upload attach claims (with rollback on conflict/error), `DELETE /uploads/:id` rejecting attached uploads (`409 UPLOAD_ATTACHED`), circuit breaker ignoring 4xx/user errors, conditional atomic listing `PATCH`/`DELETE`, hourly BullMQ `upload-cleanup` job purging expired pending & unpurged deleted uploads (incl. from `DELETE /users/me`), and committed `docs/atlas-search/listings_search.json`. Replaced deprecated Mongoose `{ new: true }` with `{ returnDocument: 'after' }`.
- **Phase 2: Auth & Email**
  - Pinned exact versions (`>= 2` weeks old): `better-auth@1.7.30`, `@node-rs/argon2@2.2.2`, `ioredis@6.2.0`, `bullmq@6.7.14`, `rate-limiter-flexible@11.8.0`.
  - Shared Zod auth/profile/deletion schemas (`shared/src/user.ts`).
  - Server: Argon2id password hasher (`server/src/lib/password.ts`), typed circuit breaker (`server/src/lib/circuit-breaker.ts`), Redis client + ping (`server/src/db/redis.ts`), `/readyz` updated to check MongoDB **and** Redis, CSRF guard (`Sec-Fetch-Site` + Origin/Referer), Redis-backed rate limiters (`auth`, `auth-email`, `users`), HTML-escaped Brevo HTTP API provider + BullMQ `email` queue + `email-dlq` dead-letter queue (`server/src/worker.ts`), Better Auth MongoDB adapter overridden with Argon2id + `ALLOWED_EMAIL_DOMAINS` hook + banned/deleted session block, `requireAuth`/`requireRole` middleware, and `/api/v1/users` (`GET /me`, `PATCH /me` strict, `GET /:id/public` login-gated without email/phone/role, `DELETE /me` password-confirmed anonymization + session revocation).
  - Client: route-level code splitting (`React.lazy` + `Suspense`), `/signup`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/settings/profile`, `/settings/account`, and `/` navbar `"Sign in"` link.
  - Verified: `format:check`, `lint`, `typecheck`, **42/42 tests** (including `mongodb-memory-server` Better Auth + Argon2id + PII + RBAC + deletion integration tests), `build`, and browser checks at `360px`, `768px`, and `1440px`.
- **Phase 0: Plan** (approved 2026-12-28)
  - Documented full architecture, schema, API/Socket.IO contracts, lifecycle rules, Atlas Search CI testing strategy, and visibility rules in `docs/PLAN.md`.
  - Updated `AGENTS.md` to reference `docs/PLAN.md`.
  - Applied approved `DESIGN.md` fixes (ghost button `#0E2A5C`, H1 `2.5rem`, yellow border/text + saturation exemption, Patrick Hand + Nunito + JetBrains Mono via `@fontsource`, light mode only, static PNG OG image).
- **Phase 1: Foundation (Part 1 — Scaffold & Design Preview)**
  - Connected repo to `https://github.com/tanujbishtt/bookloop`, pulled `README.md` without overwriting local files, created branch `phase-1-foundation`.
  - Scaffolded npm workspaces (`shared/`, `server/`, `client/`) with strict TypeScript (`6.0.3`), ESLint 10, Prettier, Vitest 5, and GitHub Actions CI (`.github/workflows/ci.yml`).
  - Pinned exact stable versions published on or before `2026-12-14` (≥ 2 weeks old).
  - Built `@bookloop/shared`: enums, INR integer paise helpers, exact email domain allowlist helpers, cursor pagination schema, API envelope types + unit tests (7/7 passing).
  - Built `@bookloop/server`: Zod env validation (`ALLOWED_EMAIL_DOMAINS` empty allowed in dev/test only, fails startup in prod; `SEARCH_BACKEND=fallback` blocked in prod), Pino logger with redaction, request IDs, Helmet + strict CSP (no external font CDNs), strict CORS, compression, request timeout, NoSQL operator/prototype-pollution rejection (`$`, `.`, `filter[$gt]`, `__proto__`), MongoDB connection (`sanitizeFilter: true`), `/healthz`, `/readyz` (MongoDB only; Redis added in Phase 2), central error handler + tests (10/10 passing).
  - Built `@bookloop/client`: Tailwind v4 tokens from `DESIGN.md`, self-hosted `@fontsource` fonts (Patrick Hand, Nunito, JetBrains Mono), base UI components (`Button`, `Input`, `Textarea`, `Select`, `Card`, `Badge`, `HighlightNotice`, `Skeleton`, `EmptyState`, `ErrorState`, `Modal`), `/design-preview`, and component tests (4/4 passing).
  - Browser-verified `/design-preview` at `360px`, `768px`, and `1440px` with 0 console errors, 0 failed network requests, single-line buttons, and zero horizontal overflow (fixed 360px badge overflow & header badge hiding caught in verification).
  - Revised `/design-preview` per review feedback: organic hand-drawn borders, ink-blue offset shadows, subtle inline SVG doodles & arrow pointing at the taped card, slight card tilt (forms stay straight and calm), solid red restricted to one main CTA + errors (`Cancel request`, `Clear filters`, `Disabled` are outline), removed green in favor of ink-blue `Available` badge with icon, yellow reserved for warnings/highlights only (privacy notice uses neutral style), removed unapproved `"Reserved: expires today"` copy (replaced with `"Listing locked while reserved"`), added inline SVG cover photo + author + condition + type to the book card, and verified all 8 `.woff2` font files (Patrick Hand, Nunito, JetBrains Mono) returned HTTP 200.
  - Completed rest of Phase 1: removed duplicate `Type:` line on `FeaturedBookCard`, added `CompactBookCard` + `CompactBookCardSkeleton` for search results, styled disabled buttons neutral grey, moved coffee-ring stains to landing page only, generated `client/public/favicon.svg` and exact `1200×630` `client/public/og-image.png`, built Landing Page (`/` with CSS book stack, asymmetric features, 3 hand-drawn steps, FAQ, honest "Coming soon" modal, real footer with `tanujb522@gmail.com` + GitHub), draft `/privacy` and `/terms` pages (mentioning Brevo, Cloudinary, and Gemini as planned services), updated `README.md`, and verified all checks (`format:check`, `lint`, `typecheck`, 28/28 tests, `build`) + browser checks at `360px`, `768px`, and `1440px`.

## Key Decisions
- College students only, single campus at launch. `ALLOWED_EMAIL_DOMAINS` (comma-separated): empty allows any verified email in `development` only; **fails startup** in `production`.
- Buyers can chat **before** sending a request. One conversation per `(listingId, buyerId)` pair (unique index), rate-limited, with block and report.
- Exchange offers with `offeredListingId` reserve/release/complete both listings atomically in MongoDB transactions.
- Reserved listings lock price/type/status edits and block direct owner delete (`409 Conflict`). Admin removal, ban, and account deletion run transaction cleanup (ban/delete also revoke sessions and disconnect Socket.IO sockets).
- Uploads tracked in `uploads` collection with owner ID; listings accept only verified `uploadIds`, never arbitrary URLs.
- `publicationYear` is optional on listings, required for fair price estimates.
- Logged-out visitors can browse/search and view listing details + OG tags; seller profile and `meetupArea` require login.
- `/readyz` checks MongoDB only in Phase 1; Redis is added in Phase 2.
- INR (`₹`), stored as integer paise.
- Providers: MongoDB Atlas, Redis (Phase 2+), Cloudinary (Phase 3), Brevo HTTP API (Phase 2), Gemini API behind interface (Phase 6).
- Self-hosted fonts via `@fontsource`. Light mode only. Static `1200×630` PNG OG image.
- Footer contact: `tanujb522@gmail.com`. Social: GitHub only.

## Open Items
- Phase 1 checkpoint: user reviews `/design-preview` at 360px, 768px, and 1440px before landing page is built.
- User needs to create free MongoDB Atlas M0 cluster and put `MONGODB_URI` + `ALLOWED_EMAIL_DOMAINS` into local `.env` (never commit `.env`).
- Later phases: Redis (Phase 2), Brevo (Phase 2), Cloudinary (Phase 3), Gemini API (Phase 6).
