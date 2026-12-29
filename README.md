# BookLoop: Second-Hand Book Exchange

A web platform for college students to buy, sell, and exchange used textbooks—with AI-assisted fair price range suggestions to take the guesswork out of pricing.

## Problem

College students often pay high prices for new textbooks every semester, while books from earlier semesters sit unused. Today, buying, selling, and exchanging mostly happens through scattered WhatsApp groups or personal contacts, making it hard to find a specific book and turning fair pricing into guesswork.

## Target Users

- **College students** looking to save money by buying or exchanging used textbooks for upcoming semesters.
- **Graduating or senior students** who want a simple, trustworthy way to sell or pass on books they no longer need.

## Planned Features (v1)

1. **Book listings with photos** — Sellers can create listings with photos, asking price, edition, and condition details.
2. **Search** — Buyers can search for books by title, author, or subject.
3. **Buy and exchange requests** — Students can send direct buy or book-for-book exchange requests on any listing.
4. **Seller chat** — Direct in-app messaging between buyers and sellers to discuss details and coordinate handoffs.
5. **AI fair price range** — Suggests a fair price range for each book. A base range is calculated from the original price, age, and condition, while AI helps assess the condition from the seller's description and photos. The seller always makes the final pricing decision.

## Proposed Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React, Vite, Tailwind CSS, React Router, TanStack Query (TypeScript) |
| Backend | Node.js, Express, Mongoose, Socket.IO (TypeScript) |
| Database & Cache | MongoDB Atlas (with Atlas Search), Redis, BullMQ |
| Auth & Media | Better Auth (Argon2id), Cloudinary, Brevo HTTP Email API |
| AI Feature | Gemini API (behind a server-side provider interface) |

## Setup Steps

```bash
npm install
cp .env.example .env   # Set MONGODB_URI and ALLOWED_EMAIL_DOMAINS locally
npm run dev:client     # Starts Vite client on http://localhost:5173
npm run dev:server     # Starts Express API on http://localhost:4000
```

Verification commands:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## Current Status

**Phase 1: Foundation** — monorepo scaffold, strict TypeScript, CI, server security foundation (`/healthz`, `/readyz`), design system tokens, `/design-preview`, landing page (`/`), `/privacy`, and `/terms` drafts are built. Auth, listings, search, requests, chat, and AI fair price features are **coming soon** in Phases 2–6.

- [x] Phase 0: Architecture, schema, API contract, and lifecycle plan (`docs/PLAN.md`)
- [x] Phase 1: Foundation, design system preview, landing page, OG image, and draft legal pages
- [ ] Phase 2: Auth and email (Better Auth + Argon2id + Brevo + Redis)
- [ ] Phase 3: Listings, signed photo uploads, and Atlas Search
- [ ] Phase 4: Requests, atomic reservation transactions, and notifications
- [ ] Phase 5: Real-time chat (Socket.IO)
- [ ] Phase 6: AI fair price range (formula + Gemini condition check)
- [ ] Phase 7–9: Moderation/admin, hardening, and deployment

---

*Built as part of the TBI-GEU Winter Internship 2026 (AI-Assisted Full Stack Web Development) by Tanuj Bisht (`TBI-26201419`).*
