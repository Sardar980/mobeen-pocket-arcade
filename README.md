# MOBEEN POCKET ARCADE

**Ultimate Retro Gaming Hub — 8 Playable Arcade Games, Missions, Progression, Cosmetics Store & Offline-First PWA**

**CREATED BY SARDAR MOBEEN • MOBEEN DIGITAL SOLUTIONS**

Live Production URL: https://mobeen-pocket-arcade.vercel.app  
GitHub Repository: https://github.com/Sardar980/mobeen-pocket-arcade

---

## Overview

**MOBEEN POCKET ARCADE** is a high-performance, browser-based retro & neon arcade platform featuring **800 playable progressive levels** (100 levels per game across 8 games), **112 verified global missions**, **34 unlockable cosmetics**, **18 achievements**, procedural Web Audio SFX/music, and offline-first PWA architecture.

## Eight Playable Arcade Games (800 Total Levels)

1. **Snake Classic (100 Levels)** — 4 retro LCD palettes, static & moving hazards, bonus bugs, coin orbs, Slow-Mo clocks, Shield bubbles, combo scoring, timed runs, and Boss Survival gauntlets every 10th level.
2. **Snake Neon (100 Levels)** — 6 cyber arena architectures (`Cyber Grid`, `Twin Gates`, `Prism Fortress`, `Crossfire`, `Laser Corridor`, `Reactor Ring`), moving neon lasers, Shield & Slow-Mo orbs, 2× Speed Surge, and Boss Overdrive stages.
3. **Space Defender (100 Missions)** — 5 space sectors, asteroid fields, swarm blitzes, Sector Boss Dreadnoughts every 10th mission (from Scout Dreadnought to Galactic Emperor), Multi-Shot/Rapid/Shield/Heal pods, and equipped Ship Skins & Space Weapon FX.
4. **Brick Breaker (100 Levels)** — 12 geometric formations across 5 visual environments, moving bricks, armored/TNT/steel/Gold Target/Bonus Coin bricks, Laser Paddle, Multi-Ball, Wide Paddle, Paddle Speed Boost, Slow-Mo ball, anti-stuck physics, and custom Paddle Designs.
5. **Pong Duel (100 Tournament Tiers + Local 2P)** — 100-step tournament ladder across 5 arenas with Curve Spin, Turbo Rally, and Ghost Pulse ball physics, rally-streak objectives, Championship Cup Finals every 10th tier, custom Paddle Designs, plus Local 2-Player mode.
6. **Road Rush (100 Stages)** — 5 road environments (`Neon Highway`, `Desert Canyon`, `Midnight Rain`, `Cyber Tunnel`, `Alpine Dusk`), lane-changing traffic with blinking amber turn signals, Near-Miss bonus system, distance/coin/near-miss/time-trial/Boss objectives, and Vehicle Skins.
7. **Maze Escape (100 Unique Solvable Mazes)** — 100 deterministic, BFS-validated unique mazes scaling from `9×9` to `23×23` across 5 themes with Gold Keys, locked doors, rhythmic floor laser traps, hidden treasure chests, gem-locked exits, and patrol drones.
8. **Memory Master (100 Levels)** — 100 progressive mind trials across 6 card themes (`Arcade Classics`, `Cosmic Fleet`, `Neon Gems`, `Cyber Fauna`, `Retro Tech`, `Mythic Relics`) scaling from `4×2` to `6×4` with move limits, countdown clocks, streak combos, full keyboard navigation, and Perfect completion rewards.

## Key Platform Systems

- **100-Level Progression Map per Game**: Locked/unlocked states, star ratings (`1–3★`), Boss crowns every 10th level, objectives, difficulty badges, rewards, Best Score, Replay, and Next Level transitions.
- **Global Mission Center (112 Verified Missions)**: Beginner, Intermediate, Advanced, Expert, Daily, Weekly, Skill, Event, and Multi-Game Campaign missions with game filter chips and duplicate-claim prevention.
- **Progression & Achievements (18 Achievements)**: XP, level/rank curve, Arcade Coins, Perfect 3-Star run bonuses, every-10th-level Milestone Bonuses, profile badges, and seamless backward-compatible save migration.
- **Arcade Cosmetics Store (34 Unlockables)**: Snake Skins, Spaceship Skins, Space Weapon FX, Paddle Designs, Road Vehicle Skins, Avatars, Background Themes, Pixel Themes, and Hyper Visual FX.
- **Web Audio Synthesizer**: 100% original procedural 8-bit/16-bit SFX and selectable chiptune music loop with independent SFX/Music volume sliders and Master Mute.
- **Offline-First PWA**: Custom app icons (`192×192`, `512×512`, `maskable`, `apple-touch-icon`), `manifest.webmanifest`, and Service Worker (`mobeen-pocket-arcade-v3`).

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
