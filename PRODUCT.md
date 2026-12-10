# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Groups of 2–8 friends or roommates (typically ~5 players) playing together on laptops/PCs in the same room or online via a shared Vercel URL.

## Product Purpose

FLUFFY BRAWL 3D is a browser-based 3D physics plush-animal party brawler inspired by *Party Animals*. Players jump into a live interactive 3D warmup arena immediately, create or join online rooms in seconds via 4-character code or invite link, pick cute 3D animals, and brawl across free-for-all survival and team modes with zero installation. Success means the live 3D arena stays wide open and playable from the first second, room joining/inviting takes one click, and in-match HUD information is instantly scannable without cluttering the battlefield.

## Positioning

Unlike install-heavy desktop party brawlers or static 2D web minigames, FLUFFY BRAWL 3D runs real 3D rigid-body active-ragdoll physics (`cannon-es` + Three.js) with zero-backend WebRTC P2P rooms directly on static Vercel hosting — including a live playable 3D warmup playground while waiting in the lobby and hybrid WASD + League-of-Legends right-click mouse controls.

## Operating Context

- Played on desktop/laptop browsers (1280×720 to 1920×1080+) with keyboard (`WASD`, `Space`, `Shift`, `Q`/`J`) and mouse (LoL-style Right-Click to move, Left-Click cursor-aimed punch/weapon/throw, Scroll Wheel zoom).
- Friends often sit in the same room shouting across laptops, sharing a 4-character room code or pasting an invite link (`?room=XXXX`).
- Players can run around, test weapons, and slap each other live in the 3D arena while waiting for everyone to join or while the host picks a map.

## Capabilities and Constraints

- **Must preserve all existing gameplay, physics, and P2P room functionality untouched:**
  - 6 procedural 3D plush animals (Nemo Corgi, Mochi Mèo, Quack Vịt, Dino Mập, Sharky Béo, Pao Gấu Trúc).
  - 4 enlarged 3D arenas across 2 modes: Last Stand (`Tàu Ngầm Đắm`, `Tảng Băng Nứt`) and Team Battle (`Cướp Kẹo Khổng Lồ`, `Đá Bóng Thú Cưng`).
  - Live playable 3D Lobby Warmup arena where players move/jump/punch before match start.
  - WebRTC P2P (`PeerJS`) online rooms (2–8 players) + Solo with Bot AI (0–5 bots) + Round target selector (1–3 rounds) + Team switching (Red/Blue) + Copy Code & Copy Invite Link.
  - In-match HUD: Timer, Round/Alive tracker or Red-vs-Blue scoreboard, dynamic hazard warnings (steam vents, cracking ice), countdown/goal/round-win banners, local player Stamina & KO bars, held weapon + ammo indicator, Spectator Sabotage indicator, Graphics Quality toggle (`Cao`/`Mượt`) + live FPS readout, Mute toggle, Return/Leave room button, and Match Over Podium screen with rankings & replay controls.
- **Language:** Vietnamese UI copy throughout.
- **Performance:** UI overlays must remain GPU-lightweight so the 60fps Three.js + Cannon-es canvas never drops frames.

## Brand Commitments

- Name: **FLUFFY BRAWL 3D** (Đại Chiến Thú Bông).
- Playful, energetic, inviting party-game spirit centered on cute 3D plush animals — never gloomy or overly corporate.

## Evidence on Hand

- Live Three.js 3D viewport (`src/game/renderer.ts`) renders the actual 3D arenas, sunlit sky dome, GPU ocean shader, and playable 3D plush animals behind every UI overlay (`src/components/LobbyScreen.tsx`, `src/components/GameHUD.tsx`, `src/App.tsx`).

## Product Principles

1. **The 3D Stage Leads:** The live playable 3D arena is the hero; UI overlays dock to edges or float compactly so players can always see and move around the 3D playground.
2. **One-Click Room Entry:** Creating a room, copying an invite link, or pasting a code/link to join must be effortless and immediate.
3. **Glanceable Combat Telemetry:** During a match, timer, score, stamina, KO risk, held weapon, and hazard warnings must read in under half a second without obscuring gameplay.
4. **Zero-Friction Warmup-to-Match Flow:** Transitioning from home preview to room lobby to countdown to victory podium should feel cohesive and continuous.
