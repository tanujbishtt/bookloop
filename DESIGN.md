---
version: "alpha"
name: "Hand-Drawn Sketch-Note"
description: "Hand drawn landing page, notebook paper background, sketch style, doodles, handwriting font, casual and fun design. Ideal for landing pages, modern websites. AI-ready template."
colors:
  primary: "#F4F1EA"
  secondary: "#0E2A5C"
  tertiary: "#D12828"
  neutral: "#333333"
  surface: "#FFFFA5"
typography:
  h1:
    fontFamily: Patrick Hand
    fontSize: 2.5rem
    fontWeight: 400
  body-md:
    fontFamily: Patrick Hand
    fontSize: 1rem
    fontWeight: 400
rounded:
  sm: 4px
  md: 8px
  lg: 16px
components:
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.primary}"
    padding: 12px
---

## Overview

BookLoop should feel like a well-used college notebook: casual, warm and hand-made, while staying easy to use. These rules cover the whole product. Heavy decoration belongs on the landing page; app screens (search, forms, chat, admin) stay calm.

- Density: 5/10 — Balanced
- Variance: 8/10 — Expressive
- Motion: 4/10 — Subtle

- **Style:** Authentic, Informal, Creative
- **Keywords:** sketch, note, hand-drawn, doodle, paper, notebook, pencil, casual, fun
- **Era:** Modern Casual
- **Light/Dark:** ✓ Full / ✗ No

## Colors

- **Background** (#F4F1EA) — Primary background surface
- **Text** (#0E2A5C) — Primary text color
- **Accent** (#D12828) — Primary accent, CTAs and interactive elements (4.6:1 contrast on `#F4F1EA`; keep solid opacity on normal text and buttons)
- **Graphite Grey** (#333333) — Secondary text, borders, muted elements
- **Highlighter Yellow** (#FFFFA5) — Warning states and attention highlights; always pair with a dark border (`#333333` or `#0E2A5C`), dark text (`#0E2A5C`), and clear wording (never color alone)


## Typography

All fonts are self-hosted via `@fontsource` (no external font CDN requests).

- **Display / Headings / Buttons / Landing Page:** Patrick Hand — Weight 400 (the only weight Patrick Hand has), tight tracking, used for headline impact, button labels, and the landing page
- **Forms / Chat / Admin / Small UI Text:** Nunito — Weights 400, 500, 600, 700, 16px/1.6 line-height, max 72ch per line, used for readable app screens, inputs, chat messages, tables, admin panels, and small labels
- **Monospace:** JetBrains Mono — Used for code, ISBNs, metadata, and technical values

Scale:
- Hero: clamp(2.5rem, 5vw, 4rem)
- H1: 2.5rem
- H2: 1.5rem
- Body: 1rem / 1.6
- Small: 0.875rem


## Layout

- **Grid:** CSS Grid primary. Max-width containment: 1280px centered with 1.5rem side padding.
- **Spacing rhythm:** Balanced. Base unit: 0.5rem (8px).
- **Section vertical gaps:** clamp(4rem, 8vw, 8rem).
- **Hero layout:** Asymmetric composition.
- **Feature sections:** Asymmetric grid with varied card sizes. No 3-equal-columns.
- **Mobile collapse:** All multi-column layouts collapse below 768px. No horizontal overflow.
- **z-index contract:** base (0) / sticky-nav (100) / overlay (200) / modal (300) / toast (500).


## Elevation & Depth

Spiral binding, coffee ring stains, arrows, stick figures, speech bubbles, matte paper grain, horizontal rule lines, ink bleed.

- **Physics:** Ease-out curves, 200-300ms duration. Smooth and predictable.
- **Entry animations:** Fade + translate-Y (16px → 0) over 420ms ease-out. Staggered cascades for lists: 80ms between items.
- **Hover states:** Subtle color shift + shadow adjustment over 200ms.
- **Page transitions:** Fade only (200ms).
- **Performance:** Only transform and opacity animated. No layout-triggering properties.


## Shapes

Base corner radius: 8px. See rounded tokens in front matter for the full scale.


## Components

- **Primary Button:** Subtly rounded (0.5rem) shape. Accent color fill. Hover: 8% darken + subtle lift shadow. Active: -1px translate tactile press. Weight 400, no faux bold. No outer glows.
- **Secondary / Ghost Button:** Outline variant. 1.5px border in muted color (`#333333`). Text in navy ink (`#0E2A5C`). Hover: subtle background fill.
- **Cards:** Subtly rounded (0.5rem) corners. Paper (#F4F1EA) background; yellow is only for highlights and warnings (with a dark border and `#0E2A5C` text). Subtle tinted shadow (0 2px 12px rgba(14,42,92,0.08)). 1px border stroke.
- **Inputs:** Label above input. 1px border stroke. Focus ring: 2px accent color offset 2px. Error text below in semantic red. No floating labels.
- **Navigation:** Primary surface background. Active item: accent color indicator. Active item is also underlined.
- **Skeletons:** Shimmer animation matching component dimensions. No circular spinners.
- **Empty States:** Icon-based composition with descriptive text and action button.


## Do's and Don'ts

- No emojis in UI — use icon system only (Lucide, Heroicons)
- No pure black (#000000) — use off-black or charcoal variants
- No oversaturated accent colors (saturation cap: 80%; highlighter yellow `#FFFFA5` is exempt)
- No 3-column equal-width feature layouts — use zig-zag or asymmetric grid
- No `h-screen` — use `min-h-[100svh]`
- No AI copywriting clichés: "Elevate", "Seamless", "Unleash", "Next-Gen"
- No external placeholder images — use inline SVG for decorative artwork (the Open Graph preview image is a static 1200×630 PNG)
- No generic lorem ipsum in demos

- Do Notebook paper background (lines/grid)
- Do Handwriting-style fonts
- Do Doodle/Sketch illustrations
- Do Imperfect/Organic shapes
- Do 'Sticker' or 'Tape' effects


## Landing Page

1. Navbar: logo, links, CTA.
2. Hero: asymmetric, with headline, subtitle, two buttons (Browse books, Sell a book) and a CSS-drawn stack of books.
3. Features: asymmetric grid (search, sell or exchange, AI fair price).
4. How it works: three hand-drawn steps.
5. FAQ, then a final CTA.
6. Footer: secondary navigation, privacy policy, terms of use, contact, social icons (real links only), "Copyright 2026".

No testimonials until real users give them. No pricing tiers: v1 has no payments or paid plans.

<!-- Source: https://designmd.app/library/hand-drawn-sketch-note · designmd.app -->
