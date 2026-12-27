# MOBEEN POCKET ARCADE

**Ultimate Retro Gaming Hub — 8 Playable Arcade Games, Missions, Progression, Cosmetics Store & Offline-First PWA**

**CREATED BY SARDAR MOBEEN • MOBEEN DIGITAL SOLUTIONS**

Live Production URL: https://mobeen-pocket-arcade.vercel.app  
GitHub Repository: https://github.com/Sardar980/mobeen-pocket-arcade

---

## Overview

**MOBEEN POCKET ARCADE** is a high-performance, browser-based retro & neon arcade platform engineered with React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas 2D, and Web Audio API. Every game runs on its own modular engine with keyboard and mobile touch controls, verified scoring, persistent local Guest Mode progress, campaign missions, achievements, and a functional in-game cosmetics store.

## Eight Playable Arcade Games

1. **Snake Classic** — Nostalgic retro dot-matrix handheld edition with `14×14`, `20×20`, and `26×26` grids, speed presets, solid walls or wrap-around mode, +50 bonus bugs, swipe & D-Pad controls.
2. **Snake Neon** — Cyberpunk glowing arenas (`Cyber Grid`, `Twin Gates`, `Prism Fortress`), obstacle walls, special orbs (`Mega Gold`, `Speed Surge`, `Shrink Pulse`), difficulty tiers, particle sparks, and equipped Store Snake Skins.
3. **Space Defender** — Alien formations, escalating waves, Sector Boss battles every 3rd wave, enemy plasma, Triple-Shot/Shield/Rapid/Medkit power-ups, auto-fire toggle, and equipped Spaceship Skins.
4. **Brick Breaker** — 5 progressive stages with armored, explosive TNT, and steel bricks, Multi-Ball, Wide Paddle, Slow Ball, Extra Life power-ups, lives, and combo physics.
5. **Pong Duel** — Classic neon paddle duel with spin physics, escalating rally speed, Single-Player vs AI (`Easy` / `Medium` / `Hard`), **Local Two-Player** mode, and configurable score limits (`5` / `7` / `11`).
6. **Road Rush** — 4-lane highway traffic dodging across 3 road environments (`Neon Highway`, `Desert Canyon`, `Midnight Rain`), coins, Shield/Magnet/Nitro boosts, Turbo hold, distance tracking, and equipped Vehicle Skins.
7. **Maze Escape** — Procedurally generated guaranteed-solvable progressive mazes, Gold Keys & locked doors, collectible gems, patrol hazard drones, lives, and countdown timer.
8. **Memory Master** — Retro card-matching across `4×3`, `4×4`, and `6×4` boards, countdown clock, move counter, streak multipliers, full keyboard grid navigation, and best-time records.

## Key Platform Systems

- **Campaign & Mission Center**: 20 verified missions across Beginner, Intermediate, Advanced, Daily, Weekly, Special Event, Game-Specific, and Multi-Game Campaign tiers with duplicate-claim prevention.
- **Progression & Achievements**: XP, level/rank curve, Arcade Coins, 12 achievements with profile badges, and per-game career statistics.
- **Arcade Cosmetics Store**: 23 unlockable items (Snake Skins, Spaceship Skins, Road Vehicles, Avatars, Background Themes, Pixel Themes, Hyper Particle FX) with actual coin deduction, ownership checks, and live rendering in-game & across the UI.
- **Web Audio Synthesizer**: 100% original procedural 8-bit/16-bit SFX and selectable chiptune music loop with independent SFX/Music volume sliders and Master Mute.
- **Offline-First PWA**: Custom app icons (`192×192`, `512×512`, `maskable`, `apple-touch-icon`), `manifest.webmanifest`, and resilient Service Worker (`public/sw.js`) caching the app shell and static assets for offline gameplay.

---

## Installation & Local Development

### Prerequisites
- Node.js `>= 20` (tested on Node.js `22.x`)
- npm `>= 10`

### Setup & Run
```bash
git clone https://github.com/Sardar980/mobeen-pocket-arcade.git
cd mobeen-pocket-arcade
npm install
npm run dev
```

### Testing, Type-Checking, Lint & Production Build
```bash
npm test           # Run Vitest game-engine, backup, rollover & progression suite
npm run build      # Strict TypeScript check (tsc -b) + Vite production bundle (dist/)
npm run lint       # Run Oxlint static checks
npm run preview    # Preview production dist/ locally
```

---

## Environment Variables & Optional Cloud Sync (Supabase)

**Current Production Status:** `CLOUD SYNC: NOT CONNECTED` (100% functional Offline Guest Mode + Local Device Leaderboards). No environment variables or credentials are required to run or deploy the platform.

To enable optional Supabase Authentication, Cloud Profiles, and Secured Global Leaderboards in a dedicated Supabase project:

1. Create a Supabase project and execute [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
   - Enables Row-Level Security (RLS) on `profiles`, `leaderboard_scores`, `user_achievements`, and `user_missions`.
   - Enforces `(select auth.uid()) = user_id` ownership policies with `TO authenticated` and `WITH CHECK`.
   - Installs a server-side PostgreSQL trigger (`validate_arcade_score`) that rejects negative or out-of-bounds tampered scores.
2. Copy `.env.example` to `.env.local` (never commit `.env.local` or secret keys):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
   ```
3. Never expose `service_role` or secret keys in client-side `VITE_*` variables.

---

## Deployment (Vercel)

Configured via [`vercel.json`](./vercel.json) with SPA fallback rewrites and PWA cache headers:

- **Framework Preset**: Vite
- **Install Command**: `npm install`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

---

## PWA Installation Instructions

### Android (Chrome / Edge)
1. Open https://mobeen-pocket-arcade.vercel.app in Chrome on Android.
2. Tap the **Install** button in the top arcade header (or Chrome menu `⋮` → **Add to Home screen** / **Install app**).
3. Launch **Mobeen Arcade** directly from your home screen in standalone full-screen mode. After the first online visit caches the app assets, all 8 games play offline.

### Desktop (Chrome / Edge)
1. Open the production URL and click the install icon in the browser address bar (or the in-app **Install** button).

### iOS (Safari)
1. Open the production URL in Safari → tap **Share** → **Add to Home Screen**.

### Android Native APK Note
No native Android APK (Capacitor / TWA Gradle project) is bundled in this web repository. The app is distributed as an installable, Android-compatible PWA. If a Play Store APK/AAB is needed later, wrapping `dist/` with **Capacitor** (`@capacitor/core` + `@capacitor/android`) or **Bubblewrap TWA** is cleanly supported without modifying any game engine.

---

## Guest Data Backup & Restore

Guest Mode stores all progress locally in browser `localStorage` (`mobeen_pocket_arcade_v1`).

- **Export Backup**: Go to **Profile → Export Backup** to download a dated `.json` save file.
- **Restore Backup**: Go to **Profile → Restore Backup**, upload your `.json` file (or paste its JSON), and click **Import Local Save**.
- **Safety Validation**: Corrupted JSON, non-arcade files, negative coins/XP, or out-of-bounds tampered scores are safely rejected without overwriting your current Guest profile.

---

*CREATED BY SARDAR MOBEEN • MOBEEN DIGITAL SOLUTIONS*
