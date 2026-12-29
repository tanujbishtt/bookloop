# BookLoop — Phase 0 Plan

> **Status:** Planning only — awaiting approval before Phase 1 starts. No application code or git changes yet.  
> **Repo:** `https://github.com/tanujbishtt/bookloop` (default branch `main`)  
> **Local runtime detected:** Node `v26.12.0`, npm `11.20.0`, Git `2.56.0.windows.2`

---

## 1. Confirmed Product & Design Decisions

| Topic | Decision |
| :--- | :--- |
| **Launch audience** | College students only, single campus at launch. Sign-up restricted to emails matching `ALLOWED_EMAIL_DOMAINS` (comma-separated; e.g., `[your domain]`). If empty: allow any verified email in `development` only; **fail startup** in `production`. |
| **Visibility (logged-out vs. logged-in)** | Logged-out visitors can browse/search listings and view book details (photos, price, condition, description, type, fair price range, OG tags). **Seller profile and `meetupArea` require login** (strictly omitted server-side from public DTOs and OG tags when unauthenticated). |
| **Chat timing** | Buyers can chat **before** sending a request. **One conversation per `(listingId, buyerId)`**, rate-limited, with block and report. |
| **Exchange offers** | If `offeredListingId` is set, buyer must own it and it must be `available`. Both listings are reserved on accept, released on cancel, and marked `exchanged` on completion (inside MongoDB transactions). |
| **Uploads** | Track every upload with its owner in an `uploads` collection. Listings accept only verified `uploadIds` owned by the seller — **never** arbitrary URLs. |
| **Repo & docs** | In Phase 1, connect `c:/Users/tanuj/Downloads/BookLoop` to `tanujbishtt/bookloop`, pull `README.md` without overwriting local files, apply `DESIGN.md` fixes, and commit `AGENTS.md`, `DESIGN.md`, and `docs/PLAN.md`. |
| **Typography & loading** | **Patrick Hand** (weight `400`) for headings, buttons, and landing page. **Nunito** (`400/500/600/700`) for forms, chat, admin, and small UI text. **JetBrains Mono** for code, ISBN, and metadata. **Self-hosted via `@fontsource`** (no external font CDN requests). |
| **Currency & meetup** | **INR (`₹`)**, stored as integer **paise** (`100 paise = ₹1`). Optional `meetupArea` text field on listings (visible only to logged-in users). Never show phone or email. |
| **Providers** | **Brevo** (HTTP API) for email · **Gemini API** (server-side behind provider interface) for Phase 6 condition assessment · **Cloudinary** for images · **MongoDB Atlas** (+ Atlas Search) · **Redis** (cache, rate limits, BullMQ, Socket.IO adapter — added in Phase 2+). |
| **Theme & footer** | **Light mode only**. Contact: `tanujb522@gmail.com`. Social: GitHub link only (`https://github.com/tanujbishtt/bookloop`). Static **1200×630 PNG** OG image (`og-image.png`). |

### Approved `DESIGN.md` Fixes (to be applied in Phase 1)
1. **Ghost / secondary button text:** `#0E2A5C` (navy ink), not `colors.primary` (`#F4F1EA`).
2. **H1 size:** Standardized to `2.5rem` (`40px`) in both frontmatter and Typography Scale.
3. **Yellow highlight boxes (`#FFFFA5`):** Always include a dark border (`#333333` or `#0E2A5C`), dark text (`#0E2A5C`, `13.36:1` contrast), and explicit wording (never color alone).
4. **Saturation cap (`80%`):** Explicitly exempts highlighter yellow (`#FFFFA5`).
5. **Typography:** Patrick Hand for headings/buttons/landing page; Nunito for forms/chat/admin/small text; JetBrains Mono for code/ISBN/metadata.
6. **Mode:** Light mode only confirmed.
7. **OG preview image:** Static `1200×630` PNG (`inline SVG` rule applies to decorative in-app artwork).
8. **Red accent margin note:** `#D12828` on `#F4F1EA` (and vice versa) is `4.6:1` (passes WCAG AA); never reduce opacity on red text or buttons.

---

## 2. System Architecture

### Monorepo Layout (npm workspaces)
```text
BookLoop/
├── client/          # React + Vite + Tailwind + React Router + TanStack Query + Socket.IO client
├── server/          # Node + Express + TypeScript (strict) + Mongoose + Better Auth + Socket.IO
│   └── src/
│       ├── index.ts     # HTTP + Socket.IO server (serves client/dist + injects OG tags in prod)
│       └── worker.ts    # BullMQ worker entry (email, image, ai-price, notifications + DLQ)
├── shared/          # TypeScript types, Zod schemas, enums, price formula, cursor helpers
├── docs/
│   └── PLAN.md      # This plan
├── .github/workflows/ci.yml
├── .env.example
├── AGENTS.md
├── DESIGN.md
├── PROGRESS.md
└── README.md
```

### Runtime Architecture

```mermaid
flowchart LR
    Browser["Browser (React SPA + Socket.IO)"] -->|"HTTPS + First-Party Cookies"| Express["Express Server (Node TS)"]
    Express --> Auth["Better Auth (Argon2id + MongoDB Adapter)"]
    Express --> Mongo[("MongoDB Atlas + Atlas Search")]
    Express --> Redis[("Redis (Phase 2+: Cache, Rate Limits, Pub/Sub, BullMQ)")]
    Express --> SocketIO["Socket.IO (Redis Adapter)"]
    SocketIO --> Redis
    Redis --> Worker["BullMQ Worker + DLQ"]
    Worker --> Brevo["Brevo HTTP API (Email)"]
    Worker --> Gemini["Gemini API (Condition Check)"]
    Worker --> Cloudinary["Cloudinary (WebP + EXIF Strip)"]
    Express --> Cloudinary
    Express -.->|"OTel + Pino"| Obs["Logs / Traces / Alerts"]
```

### Key Architectural Guarantees
- **First-party cookies & SEO:** In production, Express serves `client/dist` on the same origin (cookies are `HttpOnly`, `Secure`, `SameSite=Lax`). On `GET /books/:id`, Express injects escaped `<title>`, `<meta name="description">`, Open Graph, and Twitter tags directly into `index.html` for non-JS link crawlers — **without** seller name, seller email, or `meetupArea`.
- **Stateless server:** Sessions (MongoDB via Better Auth), cache/rate limits/BullMQ/Socket.IO adapter (Redis, Phase 2+) live outside process memory. Each authenticated Socket joins a `user:<userId>` room so bans/deletions can disconnect sockets across instances via the Redis adapter.
- **Auth & security:** Better Auth overridden to use **Argon2id** (`@node-rs/argon2`). CSRF protection (Origin/`Sec-Fetch-Site` checks + Better Auth CSRF), strict CORS, Helmet + strict CSP (no external font CDN), Zod validation on every input, NoSQL operator rejection + `mongoose.set('sanitizeFilter', true)`, RBAC (`user`, `admin`) + server-side ownership checks on every route and Socket event.
- **Concurrency & idempotency:** `idempotencyKeys` collection (24h TTL) guards listing creation, sending requests, accepting requests, and email jobs. All request/listing state transitions (`accept`, `cancel`, `complete`, admin removal, ban, account deletion) run inside **MongoDB transactions**, backed by partial unique indexes on `requests`.
- **Resilience:** Timeouts on every HTTP/external call; circuit breakers on Brevo, Gemini, and Cloudinary only; BullMQ retries with exponential backoff and dead-letter queues (DLQ).
- **Readiness checks (`/readyz`):**
  - **Phase 1:** checks **MongoDB only** (ping).
  - **Phase 2+:** checks **MongoDB and Redis**.

---

## 3. Database Schema (MongoDB / Mongoose)

All prices are integer **paise** (`originalPricePaise`, `askingPricePaise`, `offeredPricePaise`). Public user projections (only returned to **authenticated** users) **never** include `email` or phone numbers — only `{ id, name, avatarUrl, campus, bio, memberSince }`.

### Auth Collections (Better Auth MongoDB Adapter)
- **`user`:** `_id`, `name`, `email` *(unique, private)*, `emailVerified`, `image`, `role` (`'user' | 'admin'`, default `'user'`), `campus` *(optional)*, `bio` *(max 280)*, `isBanned` *(bool)*, `bannedAt`, `deletedAt` *(soft-delete/anonymize)*, `notificationPrefs` (`emailOnRequest`, `emailOnMessageReminder`), `createdAt`, `updatedAt`.
  - Indexes: unique `{ email: 1 }`, `{ role: 1 }`, `{ deletedAt: 1 }`.
- **`session`**, **`account`**, **`verification`**: managed by Better Auth.

### Domain Collections

| Collection | Core Fields | Key Indexes |
| :--- | :--- | :--- |
| **`uploads`** | `_id`, `ownerId`, `publicId` *(unique, server-generated under `bookloop/<purpose>/<ownerId>/<uuid>`)*, `url` *(canonical Cloudinary HTTPS URL built server-side)*, `mimeType` (`image/jpeg\|image/png\|image/webp`), `bytes`, `width`, `height`, `purpose` (`listing\|avatar`), `status` (`pending\|attached\|deleted`), `listingId?`, `createdAt`, `expiresAt?` *(24h cleanup target for `pending`)* | Unique `{ publicId: 1 }` · `{ ownerId: 1, purpose: 1, status: 1 }` · `{ status: 1, expiresAt: 1 }` |
| **`listings`** | `_id`, `sellerId`, `title`, `author`, `isbn?`, `edition?`, `subject`, `description` (≤2000), `condition` (`new\|like_new\|good\|fair\|worn`), `publicationYear?` *(optional on listing, required for price estimate)*, `originalPricePaise`, `askingPricePaise`, `type` (`sell\|exchange\|both`), `exchangePreferences?`, `meetupArea?` (≤120, **login required to view**), `photos[]` (`uploadId, publicId, url, width, height, alt, order`, max 5 — derived from `uploads`), `status` (`available\|reserved\|sold\|exchanged\|removed`), `reservedByRequestId?`, `aiPriceAssessment` (`formulaLowPaise?, formulaHighPaise?, formulaVersion?, llmConditionScore?, llmConditionLabel?, llmNotes?, llmStatus: 'pending'\|'completed'\|'failed'\|'skipped', finalLowPaise?, finalHighPaise?, assessedAt?`), `savedCount`, `viewCount`, `createdAt`, `updatedAt`, `deletedAt?` | `{ status: 1, createdAt: -1, _id: -1 }` · `{ status: 1, askingPricePaise: 1, _id: 1 }` · `{ status: 1, askingPricePaise: -1, _id: -1 }` · `{ status: 1, subject: 1, type: 1, condition: 1, createdAt: -1 }` · `{ sellerId: 1, status: 1, createdAt: -1 }` · sparse `{ isbn: 1 }` · **Atlas Search** `listings_search` (fuzzy on `title, author, subject, isbn, description`; filters on `status, subject, type, condition, askingPricePaise`) |
| **`savedListings`** | `_id`, `userId`, `listingId`, `createdAt` | Unique `{ userId: 1, listingId: 1 }` · `{ userId: 1, createdAt: -1, _id: -1 }` |
| **`conversations`** | `_id`, `listingId`, `buyerId`, `sellerId`, `activeRequestId?` *(nullable — chat allowed before request)*, `lastMessageAt?`, `lastMessagePreview?` (≤120), `lastMessageSenderId?`, `buyerUnreadCount`, `sellerUnreadCount`, `buyerLastReadAt?`, `sellerLastReadAt?`, `lastEmailReminderSentAt?`, `createdAt`, `updatedAt` | **Unique `{ listingId: 1, buyerId: 1 }`** · `{ buyerId: 1, lastMessageAt: -1, _id: -1 }` · `{ sellerId: 1, lastMessageAt: -1, _id: -1 }` · `{ lastMessageAt: -1, lastEmailReminderSentAt: 1 }` |
| **`messages`** | `_id`, `conversationId`, `senderId`, `clientMessageId` *(client UUID for optimistic UI + dedupe)*, `type` (`text\|system`), `body` (≤1000, plain text), `systemEvent?`, `createdAt` | `{ conversationId: 1, createdAt: -1, _id: -1 }` · Unique `{ conversationId: 1, clientMessageId: 1 }` |
| **`requests`** | `_id`, `listingId`, `buyerId`, `sellerId`, `conversationId` *(linked to the `listing+buyer` conversation)*, `type` (`buy\|exchange`), `offeredPricePaise?`, `offeredBookTitle?`, `offeredBookAuthor?`, `offeredBookCondition?`, `offeredListingId?` *(optional ref to buyer's own listing for in-app swap)*, `message?` (≤500), `status` (`pending\|accepted\|rejected\|cancelled\|completed`), `statusHistory[]` (`status, byUserId, role, at, note?`), `respondedAt?`, `completedAt?`, `createdAt`, `updatedAt` | Partial unique `{ listingId: 1, buyerId: 1 }` where `status: 'pending'` · **Partial unique `{ listingId: 1 }` where `status: 'accepted'`** · **Partial unique `{ offeredListingId: 1 }` where `status: 'accepted'` and `offeredListingId: { $type: 'objectId' }`** · `{ buyerId: 1, status: 1, createdAt: -1, _id: -1 }` · `{ sellerId: 1, status: 1, createdAt: -1, _id: -1 }` |
| **`blocks`** | `_id`, `blockerId`, `blockedId`, `createdAt` | Unique `{ blockerId: 1, blockedId: 1 }` · `{ blockedId: 1, blockerId: 1 }` |
| **`reports`** | `_id`, `reporterId`, `targetType` (`user\|listing\|message`), `targetId`, `reason` (`spam\|scam\|harassment\|inappropriate\|fake_listing\|other`), `details` (≤1000), `status` (`open\|reviewing\|resolved\|dismissed`), `adminNote?`, `resolvedBy?`, `resolvedAt?`, `createdAt`, `updatedAt` | `{ status: 1, createdAt: -1, _id: -1 }` · `{ reporterId: 1, targetType: 1, targetId: 1 }` · `{ targetType: 1, targetId: 1 }` |
| **`notifications`** | `_id`, `userId`, `type`, `title`, `body`, `linkPath`, `relatedId?`, `readAt?`, `createdAt` | `{ userId: 1, readAt: 1, createdAt: -1, _id: -1 }` |
| **`auditLogs`** | `_id`, `actorId`, `action`, `targetType`, `targetId`, `metadata` *(no PII/secrets)*, `requestId`, `createdAt` | `{ createdAt: -1 }` · `{ targetType: 1, targetId: 1, createdAt: -1 }` |
| **`idempotencyKeys`** | `_id`, `key`, `userId`, `route`, `statusCode`, `responseBody`, `createdAt`, `expiresAt` | Unique `{ key: 1, userId: 1, route: 1 }` · TTL `{ expiresAt: 1 }` (24h) |

### State Machines

```mermaid
stateDiagram-v2
    [*] --> available
    available --> reserved: Request accepted (tx; both listings if exchange)
    reserved --> sold: Buy deal completed (tx)
    reserved --> exchanged: Exchange deal completed (tx; both listings)
    reserved --> available: Accepted request cancelled / admin removal / ban / account delete (tx)
    available --> removed: Owner delete / admin removal / ban / account delete
    reserved --> removed: Admin removal / ban / account delete (cancels accepted request first)
```

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> accepted: Seller accepts (tx; reserves listing(s), rejects competing pending)
    pending --> rejected: Seller rejects (or auto-rejected on competing accept / removal)
    pending --> cancelled: Buyer cancels
    accepted --> completed: Seller completes (tx; listing(s) -> sold/exchanged)
    accepted --> cancelled: Either party / admin / ban / account delete (tx; releases listing(s))
```

### Lifecycle & Edge-Case Rules (Reserved Listings & Accepted Requests)

| Event | Rule (all multi-document updates run inside a MongoDB transaction) |
| :--- | :--- |
| **Accept exchange with `offeredListingId`** | Verify `offeredListingId !== listingId`, belongs to `buyerId`, is not deleted, and `status === 'available'`. Atomically reserve **both** `listingId` and `offeredListingId` (setting `reservedByRequestId` on both). Reject all other `pending` requests targeting **either** listing or offering **either** listing (add system messages + notifications). |
| **Cancel accepted request** | Either buyer or seller may cancel. Atomically mark request `cancelled` and reset `listingId` (and `offeredListingId`, if set) back to `available` with `reservedByRequestId = null`. Add system message + notify/email the counterparty. |
| **Complete accepted request** | Seller marks completed (only when `status === 'accepted'`). For `buy`: `listingId -> sold`. For `exchange`: `listingId -> exchanged` AND `offeredListingId -> exchanged` (if set). Mark request `completed`. |
| **Owner edits a `reserved` listing** | **Blocked fields:** `originalPricePaise`, `askingPricePaise`, `type`, and `status` return `409 Conflict` (*"Cancel the accepted request before changing price or listing type."*). Non-deal edits (e.g., typo in `description` or `meetupArea`) remain allowed; `offeredListingId` listings follow the same lock. |
| **Owner deletes a listing** | If `available`: soft-delete (`status = 'removed'`, `deletedAt = now`), reject all `pending` requests (notify/email buyers). If `reserved` (as target **or** `offeredListingId`): **blocked with `409 Conflict`** — owner must cancel the accepted request first so the counterparty is cleanly notified and any paired exchange listing is released. `sold`/`exchanged` listings cannot be hard-deleted (history preserved). |
| **Admin removes a listing** | Allowed on `available` and `reserved`. Sets `status = 'removed'`, `deletedAt = now`, clears `reservedByRequestId`. Rejects all `pending` requests on that listing. If there is an `accepted` request referencing it (as `listingId` **or** `offeredListingId`), cancels that request (`role: 'admin'`), **releases the counterparty's other listing back to `available`**, inserts system messages, notifies/emails both parties, and writes an `auditLog` entry. For `sold`/`exchanged`, admin can only hide from public view (`deletedAt = now`) without rewriting completed deal history. |
| **Admin bans a user** | In transaction: set `isBanned = true`, `bannedAt = now`; reject/cancel all `pending` requests involving the user; cancel all `accepted` requests involving the user (releasing the *other* user's listing back to `available` if it's an exchange or if the banned user was buyer); set the banned user's `available`/`reserved` listings to `removed`; add system messages, notify/email affected counterparties, and write `auditLog`. Post-commit (must succeed / retry): **delete all Better Auth sessions** for the user and **disconnect all active Socket.IO sockets** in room `user:<userId>` (via Redis adapter broadcast). Unbanning restores login only — removed listings and cancelled requests stay closed. |
| **User deletes own account** | Requires recent auth / password confirmation. In transaction: cancel all `accepted` requests involving the user (releasing counterparty's listing back to `available` where applicable), reject/cancel all `pending` requests, set user's `available`/`reserved` listings to `removed`, keep `sold`/`exchanged` records anonymized, anonymize PII (`name = 'Deleted User'`, email tombstone `deleted+<id>@deleted.invalid`, clear `image`/`bio`/`campus`, set `deletedAt = now`). Post-commit: revoke all Better Auth sessions, disconnect all active Socket.IO sockets (`user:<userId>`), and enqueue cleanup of unattached `pending` Cloudinary uploads. |

---

## 4. API & Real-Time Contract

All list endpoints use **cursor pagination** (`?cursor=...&limit=20`, max 50). All responses return consistent JSON envelopes with `requestId` header.

### Health & Auth
- `GET /healthz` — liveness check (no external deps).
- `GET /readyz` — readiness check (**Phase 1:** MongoDB only; **Phase 2+:** MongoDB + Redis).
- `ALL /api/auth/*` — Better Auth routes: sign-up *(server hook enforces `ALLOWED_EMAIL_DOMAINS`; if empty in `development`, allows any verified email; in `production`, startup fails if empty)*, verify email, login *(blocks banned/deleted users)*, logout, password reset request/confirm, session.

### Users & Profile (`/api/v1/users`)
- `GET /me` · `PATCH /me` *(name, campus, bio, notificationPrefs, `avatarUploadId`)* · `DELETE /me` *(account deletion flow above, requires recent auth/password)*.
- `GET /:id/public` — **auth required** (`401` when logged out). Returns public profile only — never email or phone.

### Listings (`/api/v1/listings`)
- `GET /` — **public** (search + filters `subject, type, condition, minPrice, maxPrice, status` + sort `newest, price_asc, price_desc, relevance` + cursor). **Omits** seller profile and `meetupArea` when logged out. Cached in Redis (Phase 2+) for unauthenticated popular queries.
- `GET /popular` — **public**, Redis-cached (Phase 2+) recent/popular books (no seller profile / `meetupArea`).
- `GET /mine` · `GET /saved` — **auth required** (cursor).
- `GET /:id` — **public**. When **logged out**: omits seller profile and `meetupArea`. When **logged in**: includes seller public profile, `meetupArea`, and viewer flags (`isSaved`, `existingConversationId`, `hasPendingRequest`).
- `POST /` *(auth, Idempotency-Key)* — accepts `uploadIds[]` (verified owner + `purpose: 'listing'`, never raw URLs); invalidates search/popular cache; queues async AI assessment **only if `publicationYear` is provided**.
- `PATCH /:id` *(owner)* — enforces `reserved` field lock (blocks price/type/status edits while reserved); verifies any new `uploadIds[]`; invalidates cache.
- `DELETE /:id` *(owner)* — allowed only if `available` (`409` if `reserved`); soft-deletes & rejects pending requests.
- `POST /:id/save` · `DELETE /:id/save` *(auth)* — save/unsave toggle.

### Uploads (`/api/v1/uploads`)
- `POST /sign` *(auth, rate-limited)* — generates server-owned `publicId` (`bookloop/<purpose>/<userId>/<uuid>`), inserts `pending` `uploads` record, returns signed Cloudinary upload params (JPEG/PNG/WebP allowlist, max 5 MB, EXIF stripping, WebP responsive transforms).
- `POST /confirm` *(auth, rate-limited)* — verifies upload exists in Cloudinary (type/size/dimensions) and updates the `uploads` row owned by `req.user.id`.
- `DELETE /:uploadId` *(owner check)* — marks deleted & removes from Cloudinary (blocked if attached to a `reserved` listing).

### AI Fair Price (`/api/v1/pricing`) — Phase 6
- `POST /estimate` *(auth, rate-limited)* — **requires `originalPricePaise`, `publicationYear`, and `condition`** (returns `400` if `publicationYear` is missing). Runs deterministic formula immediately; triggers Gemini condition assessment behind circuit breaker + timeout (falls back cleanly to formula).
- `POST /listings/:id/assess` *(owner, rate-limited)* — requires listing to have `publicationYear` (`400` otherwise); queues BullMQ `ai-price` job for attached photos + description.

### Requests (`/api/v1/requests`)
- `POST /listings/:listingId/requests` *(auth, Idempotency-Key)* — checks not owner, not blocked (either direction), listing is `available`; if `offeredListingId` is set, verifies buyer owns it, not deleted, `offeredListingId !== listingId`, and `status === 'available'`; auto-links/creates `listingId+buyerId` conversation and inserts a `system` message.
- `GET /incoming` · `GET /outgoing` *(auth, cursor)* · `GET /:id` *(buyer or seller only)*.
- `POST /:id/accept` *(Idempotency-Key, seller only, MongoDB transaction)* — reserves target listing **and** `offeredListingId` (if set), marks winning request `accepted`, rejects competing pending requests on either listing, adds system messages, enqueues email & notification jobs.
- `POST /:id/reject` *(seller only)* · `POST /:id/cancel` *(buyer or seller; if `accepted`, releases both listings in transaction)* · `POST /:id/complete` *(seller only; marks request `completed` and listing(s) `sold`/`exchanged` in transaction)*.

### Conversations & Chat (`/api/v1/conversations`)
- `POST /` *(auth, rate-limited)* — get-or-create conversation by `{ listingId }` (`buyerId = session.user.id`); checks not owner, not blocked.
- `GET /` *(auth, cursor)* — user's inbox (as buyer or seller) with listing snippet, counterparty public profile, unread count.
- `GET /:id` *(participant only)* — conversation metadata + linked `activeRequest` summary.
- `GET /:id/messages` *(cursor, participant only)* — paginated history.
- `POST /:id/messages` *(rate-limited, participant only, block check)* — REST fallback / idempotent via `clientMessageId`.
- `POST /:id/read` *(participant only)* — resets unread counter + updates `lastReadAt`.

### Socket.IO Events
Authenticated from the Better Auth cookie on handshake; uses Redis adapter (Phase 2+/5). Every socket joins `user:<userId>` (for targeted notifications & instant ban/delete disconnect). Every event re-verifies auth, `isBanned === false`, participation, and block status.
- **Client → Server:** `conversation:join`, `conversation:leave`, `message:send` *(with ack)*, `message:read`, `typing:start`, `typing:stop`.
- **Server → Client:** `message:new`, `message:read`, `typing:update`, `conversation:updated`, `notification:new`.

### Notifications, Safety & Admin
- `GET /api/v1/notifications` *(cursor + unreadCount)* · `POST /:id/read` · `POST /read-all`.
- `GET /api/v1/blocks` · `POST /api/v1/blocks/:userId` · `DELETE /api/v1/blocks/:userId`.
- `POST /api/v1/reports` *(rate-limited)*.
- **Admin (`/api/v1/admin`, `role === 'admin'`):** `GET /overview` · `GET /reports` · `PATCH /reports/:id` · `GET /users` · `PATCH /users/:id/ban` *(full revocation + disconnect + cancel/release flow)* · `DELETE /listings/:id` *(full removal + release flow)* · `GET /audit-logs`.

### HTML Meta Injection (Crawlers)
- `GET /books/:id` (HTML route) — Express fetches the listing, escapes all values, and injects `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:image`, `og:url`, and `twitter:card` into `client/dist/index.html` (**never** including seller identity or `meetupArea`). All other non-API routes fall back to default meta tags + `/og-image.png`.

---

## 5. Search Testing Strategy (Atlas Search vs. CI)

Because `mongodb-memory-server` does **not** support MongoDB Atlas `$search`, search sits behind a `ListingSearchRepository` interface with two adapters:
- **`AtlasListingSearch`** (production/staging) — uses `$search` aggregation with fuzzy typo tolerance, filtering, sorting, and cursor pagination.
- **`RegexFallbackListingSearch`** (local dev & CI only when `SEARCH_BACKEND=fallback`) — escaped regex + indexed filters. Production **fails startup** if `SEARCH_BACKEND=fallback` unless explicitly overridden.

Testing in CI has **three layers**:
1. **Unit tests (always in CI):** Verify `AtlasListingSearch` pipeline construction (fuzziness, compound filter clauses, price bounds, sort order, cursor tie-breaking, special-character sanitization, operator-injection rejection).
2. **Integration tests (always in CI, in-memory replica set):** Run full `GET /api/v1/listings` HTTP tests (filters, sorting, cursor pagination, logged-out field redaction, empty results, error handling) against `RegexFallbackListingSearch`.
3. **Live Atlas Search smoke test (optional / pre-release):** A dedicated workflow job (`workflow_dispatch` + scheduled/protected branch only, using `MONGODB_ATLAS_TEST_URI` secret — skipped on fork PRs) seeds fixtures into a test Atlas M0 cluster with the `listings_search` index and verifies real typo-tolerant `$search` queries end-to-end.

---

## 6. Screens & Routes

| Area | Route | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| **Public** | `/` | No | Landing page (per `DESIGN.md`: asymmetric hero with CSS book stack, asymmetric features, 3 hand-drawn steps, FAQ, final CTA, real footer) |
| | `/design-preview` | No | Phase 1 token & base component gallery for visual review (360/768/1440px) |
| | `/books` | No | Search (debounced, cancel stale), filters, sort, cursor pagination, skeletons, empty/error states |
| | `/books/:id` | No *(gated sections)* | Photos, INR price, fair price range, description, status. **Logged out:** prompt card instead of seller profile & `meetupArea`. **Logged in:** seller card, `meetupArea`, **Message seller**, **Send request**, **Save**, **Report**. |
| | `/privacy`, `/terms` | No | Legal pages (linked from footer) |
| **Auth** | `/login`, `/signup` | No | Email/password auth; signup notes campus-domain eligibility |
| | `/verify-email`, `/forgot-password`, `/reset-password` | No | Account verification and recovery |
| **App** | `/users/:id` | **Yes** | Seller public profile + active listings + **Block/Report** |
| | `/sell`, `/books/:id/edit` | Yes | Create/edit listing, signed upload (`uploadIds`), optional `meetupArea` & `publicationYear`, AI fair price helper (requires `publicationYear`), locked price/type notice when `reserved` |
| | `/my-listings`, `/saved` | Yes | Manage own listings (`available/reserved/sold/exchanged`) & saved books |
| | `/requests` | Yes | Incoming & Outgoing tabs; accept (non-optimistic!), reject, cancel, complete; exchange shows offered listing |
| | `/messages`, `/messages/:conversationId` | Yes | Real-time inbox + chat (split view on desktop, stacked on mobile, optimistic send with rollback) |
| | `/notifications` | Yes | Activity feed with read/unread state |
| | `/settings/profile`, `/settings/blocked`, `/settings/account` | Yes | Profile/notification prefs, blocked users list, account deletion |
| **Admin** | `/admin` | Admin | Reports queue, user ban/unban, listing removal, audit logs |

---

## 7. AI Fair Price Formula Overview (Phase 6)

- **`publicationYear` is required for an estimate** (remains optional on listings themselves). If missing, `POST /api/v1/pricing/estimate` returns `400` and listing `aiPriceAssessment.llmStatus` is `'skipped'`.
- **Base formula (deterministic, in `shared/`):**
  - `base = originalPricePaise × ageFactor(publicationYear) × conditionFactor(condition)`
  - `low = roundTo10Rupees(base × 0.90)` · `high = roundTo10Rupees(base × 1.10)`
  - Exact factor tables will be documented in `shared/src/pricing.ts` and unit-tested in Phase 6.
- **LLM role (Gemini API, server-only):** Assesses physical condition from attached listing photos + description using Zod-validated structured JSON output. Never sets the final price or overrides the seller.
- **Fallback:** On timeout, error, rate limit, or open circuit breaker, the UI clearly shows the formula-only estimate and says *"Estimated from original price, age, and your selected condition."*

---

## 8. Phase 1: Foundation — Execution Plan

Once you approve this plan:
1. **Repo & docs:** Connect `c:/Users/tanuj/Downloads/BookLoop` to `tanujbishtt/bookloop`, fetch `README.md` without overwriting local files, apply the 7 approved `DESIGN.md` fixes, create `PROGRESS.md`, and checkout branch `phase-1-foundation`.
2. **Workspace & tooling:** Create npm workspaces (`client/`, `server/`, `shared/`), strict TypeScript configs, ESLint, Prettier, Vitest, Playwright. Check official docs and npm publish dates (stable, ≥ 2 weeks old) and pin exact versions.
3. **Server foundation:** Zod env validation (`ALLOWED_EMAIL_DOMAINS`: empty allowed only in `development`, fails startup in `production`; `SEARCH_BACKEND`: `fallback` blocked in `production`) + `.env.example`, Pino structured logger with request IDs, central error handler, Helmet + strict CSP (no external font CDNs) + CORS, Brotli compression, MongoDB Atlas connection, `/healthz`, and **`/readyz` (MongoDB only in Phase 1; Redis added in Phase 2)**.
4. **CI workflow:** GitHub Actions running lint, typecheck, unit tests, and build on PRs to `main`.
5. **Design system & preview:** Tailwind v4 theme tokens from updated `DESIGN.md`, self-hosted `@fontsource` fonts (`@fontsource/patrick-hand`, `@fontsource/nunito`, `@fontsource/jetbrains-mono`), base UI components (Button, Ghost Button, Input, Select, Textarea, Card, Badge, Highlighter Notice, Skeleton, Empty State, Error/Retry State, Modal, Focus Rings, Motion helpers), and `/design-preview`.
6. **Verify & pause for your approval:** Run lint, typecheck, tests, build, and browser-check `/design-preview` at `360px`, `768px`, and `1440px`. **Only after you approve the preview**, build the Landing Page (`/`), static `1200×630` `og-image.png`, favicon, `/privacy` and `/terms`, then open the PR to `main`.

---

## 9. Accounts & Keys Needed for Phase 1

Only **MongoDB Atlas** is needed for Phase 1. *(Redis, Cloudinary, Brevo, and Gemini will be requested right before Phases 2, 3, and 6.)*

### MongoDB Atlas (Free M0 Cluster) — Click-by-Click
1. Go to `https://www.mongodb.com/cloud/atlas/register` and sign in / create a free account.
2. Click **Create** (or **Build a Database**) → choose **M0 Free** → pick a region closest to you (e.g., `Mumbai (ap-south-1)` on AWS) → name the cluster `bookloop-dev` → click **Create Deployment**.
3. Under **Database Access** (left sidebar): add a database user (e.g., `bookloop_app`), choose **Password** auth, generate a strong password, save it safely, and grant **Read and write to any database** (for dev).
4. Under **Network Access** (left sidebar) → **Add IP Address** → **Add Current IP Address** → **Confirm**.
5. Go to **Database** → click **Connect** on `bookloop-dev` → **Drivers** (Node.js) → copy the connection string.
6. In Phase 1, copy `.env.example` to `.env` locally and set `MONGODB_URI=...` (replace `<password>` and add `/bookloop` before `?`) and `ALLOWED_EMAIL_DOMAINS=[your domain]`. **Do not paste secrets into chat.**
