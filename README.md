<div align="center">

# Modern Home Finishing

**A bilingual (English / አማርኛ) portfolio and quote-request website for an Addis Ababa interior finishing company.**

Gypsum board ceilings · Ceramic & porcelain tiling · Painting · Electrical & plumbing · Custom built-in furniture

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict--ready-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Status](https://img.shields.io/badge/status-active-brightgreen)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Available Scripts](#available-scripts)
- [Customizing Content](#customizing-content)
- [Deployment](#deployment)
- [Known Limitations & Roadmap](#known-limitations--roadmap)
- [Contact](#contact)

---

## Overview

**Modern Home Finishing** (TikTok: [@modernfinishing2026](https://www.tiktok.com/@modernfinishing2026)) is a single-page marketing website that showcases completed interior finishing projects, embeds the company's TikTok reels, lists its services, shows its Bole Sub-City office on an interactive map, and lets prospective clients request a project quote.

The site is fully **bilingual** with a one-click English/Amharic switch, supports **light and dark themes**, and is built to be responsive from small phones to large desktop displays.

## Features

| Area | What it does |
| --- | --- |
| **Hero & dynamic background** | Crossfading architectural scenes with scroll parallax, ambient lighting, and a subtle cursor-light response on pointer devices. |
| **Project gallery** | Filterable 3D-style carousel (Gypsum & Ceilings, Ceramic & Bath, Kitchen & Furniture, Paint & Electrical) with a lightbox, keyboard and drag navigation, and an "Inquire about this project" shortcut that pre-selects the relevant trade in the contact form. |
| **TikTok showcase** | Auto-advancing reel carousel with inline playback, a full-screen theater modal, like and copy-link actions, and a link to the channel feed. |
| **Services** | Five trade categories with deliverables; selecting one scrolls to the quote form with that service pre-selected. |
| **Office location** | Google Maps integration with place lookup, address search autocomplete, satellite/map toggle, and a one-tap directions link. |
| **Quote request form** | Validated form (name, phone, optional email, property type, area, multi-select trades, notes) that issues a reference code such as `MF-2026-4821`. |
| **Bilingual UI** | Complete English and Amharic copy, with Noto Sans Ethiopic loaded for correct Ge'ez rendering. |
| **Theming** | Light/dark mode that follows the system preference and persists the user's choice. |
| **Accessibility** | Reduced-motion support (`prefers-reduced-motion`), focus-visible outlines, ARIA labels, and semantic landmarks. |

## Tech Stack

- **Framework:** [React 19](https://react.dev/) with TypeScript
- **Build tool:** [Vite](https://vite.dev/)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) (via `@tailwindcss/vite`) with a custom theme (obsidian, alabaster, and gold palette)
- **Animation:** [Motion](https://motion.dev/) (`motion/react`)
- **Maps:** [`@vis.gl/react-google-maps`](https://visgl.github.io/react-google-maps/) (Google Maps Platform, Places API)
- **Icons:** [lucide-react](https://lucide.dev/)
- **Fonts:** Bricolage Grotesque, DM Sans, Noto Sans Ethiopic (Google Fonts)

## Project Structure

```text
MHF/
├── index.html                  # HTML shell, SEO and Open Graph meta, font loading
├── vite.config.ts              # Vite + React + Tailwind; copies src/assets into dist/
├── tsconfig.json
├── package.json
├── .env.example                # Environment variable template
├── public/
│   └── assets/aistudio/        # Static media (founder portrait, video, images)
└── src/
    ├── main.tsx                # App entry point; Google Maps quota-error handling
    ├── App.tsx                 # Layout, theme + language state, hero, footer
    ├── index.css               # Tailwind import, theme tokens, keyframe animations
    ├── data/
    │   └── finishingData.ts    # Single source of truth: brand info, projects, reels, services
    ├── assets/images/          # Project and background photography
    └── components/
        ├── Navbar.tsx          # Sticky header, language and theme toggles, mobile menu
        ├── DynamicBackground.tsx
        ├── ProjectGallery.tsx
        ├── TikTokShowcase.tsx
        ├── ServicesSection.tsx
        ├── OfficeLocationSection.tsx
        ├── ContactSection.tsx
        └── SocialIcons.tsx
```

## Getting Started

### Prerequisites

- **Node.js** 20 or later (or [Bun](https://bun.sh/); a `bun.lock` is included)
- A **Google Maps Platform API key** with the *Maps JavaScript API* and *Places API (New)* enabled (optional; see [Configuration](#configuration))

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/MHF.git
cd MHF

# 2. Install dependencies
npm install        # or: bun install

# 3. Create your environment file
cp .env.example .env.local

# 4. Start the development server
npm run dev        # or: bun run dev
```

The app is served at **http://localhost:3000** (port and host are set in the `dev` script).

## Configuration

Create a `.env.local` file in the project root. It is git-ignored automatically (`.env*` is excluded, except `.env.example`).

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | For the map | Google Maps Platform key used by the **Office Location** section. Without it, the map cannot load and the section shows a friendly error state. |
| `GEMINI_API_KEY` | No | Present in `.env.example` from the AI Studio project template. It is **not used by the current source code**. |
| `APP_URL` | No | Also from the AI Studio template; not used by the current source code. |
| `DISABLE_HMR` | No | Set to `true` to disable hot reloading and file watching (used in AI Studio). |

```bash
# .env.local
VITE_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
```

> **Security tip:** Because `VITE_` variables are bundled into client code, restrict your Maps key by HTTP referrer and by API in the Google Cloud Console.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 3000 (host `0.0.0.0`). |
| `npm run build` | Create an optimized production build in `dist/`. |
| `npm run preview` | Serve the production build locally for verification. |
| `npm run lint` | Type-check the project with `tsc --noEmit`. |
| `npm run clean` | Remove `dist/` and `server.js`. |

## Customizing Content

Nearly all business content lives in **`src/data/finishingData.ts`**, so non-structural updates need no component changes:

- **`BRAND_INFO`**: company name, tagline, phone number, office address and hours, social links, and follower/like counters shown in the hero.
- **`PROJECTS`**: gallery entries (title, category, location, year, area, image, English and Amharic summaries, trades). Set `featured: true` to highlight a project.
- **`TIKTOK_REELS`**: reel ID, URLs, embed URL, and poster image.
- **`SERVICES`**: service titles, descriptions, and deliverables in both languages.

**Adding a project:** drop the photo into `src/assets/images/`, then add an object to `PROJECTS` that follows the `ProjectItem` interface, including both `summary` and `summaryAm`.

Brand colors and fonts are defined as theme tokens in `src/index.css` (`--color-gold`, `--color-obsidian`, `--font-display`, and so on).

## Deployment

The project builds to static files, so it can be hosted on any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, Firebase Hosting, or a Cloud Run container).

```bash
npm run build
```

Notes:

1. Set `VITE_GOOGLE_MAPS_API_KEY` in your host's environment settings **before** building.
2. The Vite config copies `src/assets/` into `dist/src/assets/`, because images are referenced with root-relative paths such as `/src/assets/images/...`. Do not remove this plugin.
3. Several media files are large (about 700–900 KB per photo and a 1.2 MB video). Compressing images to WebP and enabling CDN caching will noticeably improve load time on mobile networks.

## Known Limitations & Roadmap

Being upfront about what the code does today:

- **The quote form does not send data anywhere yet.** It validates input and shows a confirmation reference code locally, but there is no backend, email, or messaging integration. Until one is added, leads are not delivered to the business.
- Unused dependencies (`express`, `dotenv`, `@google/genai`) are declared but not referenced in `src/`.
- `package.json` still carries the template name `react-example`.

**Suggested next steps**

- [ ] Connect the quote form to a backend, email service (e.g. Resend, EmailJS), or the Telegram Bot API so submissions reach the team
- [ ] Rename the package and remove unused dependencies
- [ ] Convert gallery photos to WebP/AVIF and lazy-load below-the-fold images
- [ ] Add a favicon, `robots.txt`, `sitemap.xml`, and a social-sharing image
- [ ] Add automated tests and a CI workflow (type-check and build on every push)

## Contact

**Modern Home Finishing**
Bole Sub-City, Addis Ababa, Ethiopia
Mon – Sat · 8:30 AM – 6:00 PM

- Phone: [0960 13 10 20](tel:0960131020)
- TikTok: [@modernfinishing2026](https://www.tiktok.com/@modernfinishing2026)
- Telegram: [t.me/Homefinishing](https://t.me/Homefinishing)

---

<div align="center">

© 2026 Modern Home Finishing. All rights reserved.

</div>
