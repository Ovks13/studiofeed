# StudioFeed

**StudioFeed** is a playable 32-bit+ HD isometric social music world: hang out in 6 global venues, chat with people within 1–2 units, design private rooms, make 30-second beats on your Studio PC, and earn **Likes** from live upvotes.

🎮 **Play it live:** https://ovks13.github.io/studiofeed/

## Monorepo layout

```
studiofeed/
├── packages/shared/     # Shared types + catalogs: 6 venues, 3 room shapes, furniture, avatar options,
│                        # music packs, room access modes, proximity (1–2 unit) constants
├── apps/web/            # Vite + React + TypeScript game client (Canvas 2D isometric renderer)
├── apps/server/         # Colyseus + Express multiplayer server scaffold
└── docs/                # GitHub Pages build (served from main /docs)
```

## Features

- **HD isometric renderer** – high-DPI (`devicePixelRatio`) Canvas 2D with anti-aliased shapes, gradients, lighting, soft shadows, venue-specific backdrops (skylines, beaches, underground clubs), pulsing speakers and stage lights.
- **Avatar customization** – male & female clothing, 8 hair styles, 8 hair colors, body sizes (Slim, Athletic, Curvy, Broad), 6 face styles, 6 skin tones, live preview, unlock outfits with Likes.
- **Movement** – 8-direction facing with walk animation; toggle **Tap-to-Move** (A* pathfinding) or **Virtual Joystick**; WASD / Arrow keys on desktop; mobile layout with `viewport-fit=cover`, safe-area insets and Web Audio unlock on first touch.
- **1–2 unit proximity chat** – toggleable 2-unit circle, speech bubbles + chat log; ambient NPCs reply only when within range, otherwise an out-of-range hint appears.
- **World Map** – New York Rooftop, Los Angeles Rooftop, Miami Beach, Monaco Beach, Germany Underground Venue, Seattle Underground Venue, each with seating/lounge areas and a live DJ stage.
- **Private Rooms** – Square (10×10), Medium Rectangle (10×15), Large V-Shape (two connected rectangles); 2 rooms by default, extra slots purchasable with Likes; access modes Open, Friends Only, Passcode, Doorbell/Approval, VIP Guest List, plus Capacity Limit; every room has a desk with a Studio PC.
- **Furniture & Backpack** – Retro, Mid-Century and Modern styles across Chairs, Couches, Speakers, Full Fridges, Mini Fridges, Rugs and Posters; place, rotate, move and pick up; buy more with Likes.
- **Studio PC Music Creator** – 16-step sequencer, 30-second max, real Web Audio synthesis, 4 packs: Rap & Hip-Hop Beats, Electronic Beats & Samples, Rock Samples, Country & Bluegrass Samples. Save to the Phone Music Catalog and play live in rooms or on venue stages with a countdown.
- **Voting & Likes** – live upvote/downvote from you and the simulated crowd; more than 10 downvotes ends the track immediately; each upvote gives the artist +1 Like.
- **Bottom HUD** – chat bar, Backpack, Phone (Friends, Music Catalog, Likes, Shop, Avatar), World Map & Private Rooms, Help (Report Issue + Announcements).

## Local development

```bash
npm install
npm run dev          # web client at http://localhost:5173/studiofeed/
npm run dev:server   # Colyseus server at http://localhost:2567 (health: /health)
```

## Build

```bash
npm run build:web        # builds apps/web/dist and copies it to docs/ for GitHub Pages
npm run typecheck:server # tsc --noEmit for apps/server
npm run build            # both
```

GitHub Pages is configured to serve the `main` branch `/docs` folder. Vite uses `base: '/studiofeed/'`.

## Multiplayer server (`apps/server`)

Colyseus rooms (`venue`, `private_room`) with:
- synced player state and 8-direction movement
- server-enforced 1–2 unit proximity chat (messages are only delivered to players within range)
- private room access checks: Open, Friends Only, Passcode, Doorbell/Approval, VIP Guest List, Capacity Limit
- live DJ queue with 30-second max tracks
- upvote/downvote handling; more than 10 downvotes ends the track; +1 Like per upvote
- owner-only furniture placement in private rooms

## Mobile packaging (Capacitor, iOS & Android)

```bash
cd apps/web
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init StudioFeed com.studiofeed.app --web-dir dist
npm run build
npx cap add ios
npx cap add android
npx cap sync
npx cap open ios       # Xcode
npx cap open android   # Android Studio
```

For native builds set `base: './'` in `apps/web/vite.config.ts` so assets load from the app bundle. The web client already handles safe areas, touch controls and audio unlocking for mobile browsers.
