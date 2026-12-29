# BookLoop: Agent Instructions

You are the lead engineer building BookLoop, a second-hand book exchange where students buy, sell and exchange used books. Build a production-grade product, not a demo. Read `README.md`, `DESIGN.md` and `docs/PLAN.md` first.

## 0. Repository

- Work in the existing repo: https://github.com/tanujbishtt/bookloop (default branch `main`). Do not create a new repo or project folder. If it is not open locally, clone it.
- Inspect what is already there before planning, and build on it.
- One branch per phase (`phase-1-foundation`, and so on) with small, clear commits. Open a pull request to `main`; I review and merge.
- Never force-push or rewrite history.
- Keep the README's existing project and internship details. Update setup steps and status as you go.

## 1. How you work with me

- Use Planning mode. Work one phase at a time (section 8). Never start the next phase without my approval.
- Before each phase, give me: the plan, the decisions you need from me, and the accounts or keys you need, with exact click-by-click steps to get them.
- Never ask me to paste a secret into chat. Tell me which variable to add to `.env`, and keep `.env.example` updated. This repo is public: never commit secrets, user data or backups.
- After each phase: run lint, type check, tests and build; check the UI in the browser at 360px, 768px and 1440px; show me the real results. Then list what changed, how I can test it, and what is still incomplete.
- Never claim something works unless you ran it. Never skip, delete or weaken a failing test to get a pass.
- Ask when a requirement is unclear. Do not invent features.
- Ask before adding paid services, deleting data, changing the database schema destructively, or force-pushing.
- Use current stable versions that are at least two weeks old, check official docs, and pin them.
- Keep a `PROGRESS.md` with finished work, decisions and open items. Read it at the start of every session.
- `docs/PLAN.md` holds the approved architecture, schema, API contract, lifecycle rules and Phase 0 decisions. Keep it updated if an approved decision changes.
- Explain React and Tailwind specific concepts briefly. I already know general programming.

## 2. Stack

- MERN with TypeScript (strict). Monorepo: `client/`, `server/`, `shared/` (types and Zod schemas).
- Client: React, Vite, Tailwind, React Router, TanStack Query.
- Server: Node LTS, Express, Mongoose, MongoDB Atlas (with Atlas Search).
- Better Auth (MongoDB adapter), Redis, BullMQ, Socket.IO, Cloudinary.
- Email through an HTTP API (Brevo or Resend), not SMTP.
- LLM calls happen only on the server, behind a provider interface.
- In production Express serves the built client, so cookies stay first-party.

## 3. Features (v1)

- Sign up, email verification, login, password reset, profile, account deletion.
- Listings: title, author, ISBN, edition, subject, condition, photos, original price, asking price, type (sell / exchange / both).
- Search with typo tolerance, filters and sorting.
- Buy and exchange requests: send, accept, reject, cancel.
- Listing status: `available -> reserved -> sold/exchanged`; a cancelled deal returns to `available`.
- Real-time chat between buyer and seller.
- Emails: verification, password reset, request received/accepted/rejected, unread-message reminder (throttled).
- AI fair price range: a documented formula (original price, age, condition) gives the base range. The LLM only assesses condition from description and photos, with validated structured output. If the LLM fails, show the formula result. The seller decides the price.
- Report and block users; admin moderation panel.
- Not in v1: payments, delivery.

## 4. Security

- Argon2id password hashing (configure it in Better Auth; its default is different).
- Secure, HttpOnly, SameSite cookies; CSRF protection; strict CORS; security headers with CSP.
- RBAC (`user`, `admin`) enforced on the server, **plus ownership checks** on every listing, request, conversation and socket event. Write tests proving user A cannot read or change user B's data.
- Validate all input with Zod. Prevent NoSQL injection (reject operator objects, `sanitizeFilter`) and XSS.
- Rate limit auth, search, chat, uploads, email triggers and AI calls (Redis-backed).
- Signed uploads with type and size limits; strip EXIF location data.
- Never expose another user's email or phone number.

## 5. Performance and scale

- Cursor pagination on every list. Index every query. No N+1 queries (batch with `populate` or `$lookup`; verify with query logs).
- Redis cache for popular listings and search, with clear invalidation on writes.
- Debounce search and cancel stale requests.
- WebP images in responsive sizes, lazy-loaded below the fold, with width and height set.
- Brotli compression. Route-level code splitting.
- Stateless servers: sessions, cache and rate limits outside process memory; Socket.IO Redis adapter. This makes horizontal scaling and load balancing possible; do not build extra infrastructure until traffic needs it.
- Emails, image work and AI checks run in BullMQ with retries, backoff and a dead-letter queue.
- Idempotency keys for creating listings, sending and accepting requests, and email jobs.
- Accepting a request and reserving the listing happens in one transaction. Two buyers must never both win.

## 6. Reliability

- Timeouts on every external call and request. Circuit breakers on LLM, email and image services only.
- Structured logs (Pino) with request IDs, no secrets or personal data.
- OpenTelemetry tracing, error monitoring, `/healthz` and `/readyz`, p95 API latency dashboard and alert.
- Unit tests for business rules, integration tests for API flows, a few Playwright end-to-end tests.
- GitHub Actions blocks merges on failures. Deploys roll back automatically if health checks fail.
- Automated encrypted database backups stored privately. Do one test restore and document it.

## 7. UI and design

`DESIGN.md` is the source of truth for colors, type, layout, decoration, motion style and the landing page. Do not invent a different style. If it conflicts with this file on security, accessibility or honesty, this file wins; tell me about the conflict.

- Button text never wraps. Design labels to fit at 360px.
- Never remove the focus ring. Full keyboard access and WCAG AA contrast.
- Urgency is written in words ("Expires today"), never color alone.
- No horizontal page scroll at any width from 320px.
- Use `svh` for full-height layouts on mobile.
- Skeleton loaders that match final layout; no layout shift.
- Optimistic UI for chat and saved items, with rollback on failure. Not for accepting requests.
- Every list has a useful empty state, plus error and retry states.
- Smooth page transitions that never drop below 24 FPS (aim for 60), animating mainly transform and opacity. Respect `prefers-reduced-motion`.
- Fade overlapping elements as one group (opacity on the parent).
- Real copy only: no lorem ipsum, fake statistics or fake testimonials.
- Page titles, meta description, Open Graph and Twitter tags, favicon and a 1200x630 preview image. Link crawlers may not run JavaScript, so Express must inject the tags for each listing page into the HTML.

## 8. Phases

0. **Plan:** ask me (a) college students only at launch, or anyone? (b) can a buyer chat before sending a request? Then give me the architecture, schema, API list and screens, plus any conflicts you find in `DESIGN.md`.
1. **Foundation:** repo structure, TypeScript, lint, CI, env validation, logging, error handling, database. Turn `DESIGN.md` into Tailwind theme tokens and base components, show me a preview page, then build the landing page after I approve it.
2. **Auth and email.**
3. **Listings, photos, search.**
4. **Requests, status flow, notifications.**
5. **Chat.**
6. **AI price range.**
7. **Moderation and admin.**
8. **Hardening:** security review, load test, accessibility, performance, backups, restore test.
9. **Deploy:** staging, then production, with monitoring and rollback.
10. **Later, only if I ask:** PWA, then an Android app with Capacitor.

Add security, tests, logging and UI states **inside each feature phase**. Phase 8 verifies them; it is not where they begin.
