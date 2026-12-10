---
name: Fluffy Brawl 3D
description: Tactile Plushie Box Archive design system for a 3D multiplayer party brawler over a live playable arena.
colors:
  kraft-board: "#D07A3A"
  kraft-board-light: "#DC894B"
  kraft-board-deep: "#B56226"
  ink-black: "#0D0D0D"
  ink-soft: "#261D17"
  tissue-white: "#F6F6F6"
  tissue-muted: "#EAE6DF"
  shelf-recess: "#16110E"
  disabled-kraft: "#C7B29E"
  disabled-ink: "#2E2219"
  swatch-forest: "#56734D"
  swatch-steel: "#4A6B8A"
  swatch-violet: "#6B4D8E"
  swatch-brick: "#B13A2E"
typography:
  display:
    fontFamily: "'Barlow Condensed', 'Be Vietnam Pro', sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "0.02em"
  headline:
    fontFamily: "'Barlow Condensed', 'Be Vietnam Pro', sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "0.015em"
  title:
    fontFamily: "'Barlow Condensed', 'Be Vietnam Pro', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "0.015em"
  body:
    fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  none: "0px"
  xs: "2px"
  sm: "3px"
  notch: "0 0 999px 999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.ink-black}"
    textColor: "{colors.tissue-white}"
    typography: "{typography.headline}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "#201C19"
    textColor: "{colors.tissue-white}"
  button-secondary:
    backgroundColor: "{colors.tissue-white}"
    textColor: "{colors.ink-black}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  button-board:
    backgroundColor: "{colors.kraft-board}"
    textColor: "{colors.ink-black}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 10px"
  button-disabled:
    backgroundColor: "{colors.disabled-kraft}"
    textColor: "{colors.disabled-ink}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  card-box:
    backgroundColor: "{colors.kraft-board}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  card-tissue:
    backgroundColor: "{colors.tissue-white}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  input-field:
    backgroundColor: "{colors.tissue-white}"
    textColor: "{colors.ink-black}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
---

# Design System: Fluffy Brawl 3D

## Overview

**Creative North Star: "The Plushie Box Archive"**

Fluffy Brawl 3D frames its entire party-brawler interface as a physical collector's archive of stacked plushie shoeboxes docked cleanly along the edge of a live 3D arena. Rather than smothering the playable Three.js warmup stage under bubbly cartoon modals or frosted-glass popups, the interface behaves like tactile corrugated cardboard end-labels seated inside a dark recessed shelf: pulling out a character or arena slides its box toward the stage to expose crisp crinkled wrapping tissue inside.

Every surface commits to real physical material — seamless fibrous kraft paperboard (`public/textures/kraft-board.png`) paired with crinkled shoebox tissue paper (`public/textures/tissue-paper.png`), stark ink structural hairlines, one-line contour animal silhouettes, and vertical 4-chip colorway swatch columns. In active matches, the exact same paper-and-ink language contracts into high-contrast, sub-second HUD slips that stay pinned to the perimeter so combat readability never competes with the 3D physics arena.

**Key Characteristics:**
- Tactile physical materials (fibrous kraft board + crinkled tissue paper rasters) instead of flat fills or plastic gloss.
- Unobstructed live 3D stage: 70% open on desktop (`1440px+`) and top ~44% open on mobile (`390px`).
- Crisp architectural ink geometry (`1.5px` ink rules, `3px` folded-cardboard corners, zero bubbly `rounded-3xl` pills).
- Edge-to-edge stackable boxes inside a dark recessed shelf pocket with horizontal drawer-pull selection.
- Custom one-line SVG animal silhouettes and weapon glyphs replacing emoji icons everywhere.

## Colors

The palette is anchored by committed warm kraft paperboard and stark black ink, lifted by crisp tissue white for active or opened surfaces and coded with four archival pigment swatches for teams, statuses, and character colorways.

### Primary
- **Kraft Board** (`colors.kraft-board`): Primary physical surface for docked archive cards, unselected plushie/arena boxes, brand plaque, and spectator cards, layered over the seamless fibrous kraft paperboard texture.
- **Kraft Board Light** (`colors.kraft-board-light`): Subtle surface lift on cardboard button hover states.
- **Kraft Board Deep** (`colors.kraft-board-deep`): Accent crown and structural highlights on light tissue slips.

### Secondary
- **Archival Brick** (`colors.swatch-brick`): Red team badge, hazard warnings (steam vent), KO damage gauge, exhausted indicator, and destructive Leave Room action.
- **Archival Steel** (`colors.swatch-steel`): Blue team badge, team-mode tag, cracking-ice hazard banner, and connecting status notices.
- **Archival Forest** (`colors.swatch-forest`): Healthy Stamina gauge fill, tactical tip icon, and colorway swatch chip.
- **Archival Violet** (`colors.swatch-violet`): Collector colorway swatch chip accent on archive headers and cards.

### Neutral
- **Ink Black** (`colors.ink-black`): All primary typography, `1.5px` structural rules, finger-pull thumb notches, primary CTA backgrounds, active selection pills, and bottom-right controls strip.
- **Soft Ink** (`colors.ink-soft`): Secondary Vietnamese descriptions, subtitles, and metadata lines on cardboard and tissue surfaces (maintains WCAG AA ≥ 4.5:1).
- **Tissue White** (`colors.tissue-white`): Opened/pulled-out drawer liner, active HUD scoreboard, active player telemetry slip, utility buttons, and text input fills over crinkled tissue paper texture.
- **Tissue Muted** (`colors.tissue-muted`): Empty gauge tracks and eliminated player chips.
- **Shelf Recess** (`colors.shelf-recess`): Dark recessed pocket behind stackable box walls so pulled drawers reveal depth rather than leaking background canvas.
- **Disabled Kraft & Disabled Ink** (`colors.disabled-kraft`, `colors.disabled-ink`): Explicit high-contrast disabled button surface replacing muddy opacity drops.

### Named Rules
- **The Tissue-On-Pull Rule.** Kraft cardboard is the resting closed state; tissue white appears when a box is pulled open, a live HUD telemetry slip is active, or an input invites typing.
- **The Zero-Opacity-Disabled Rule.** Never fade disabled buttons with raw `opacity < 0.6` over kraft board; always swap to `disabled-kraft` + `disabled-ink` so disabled controls stay legible.

## Typography

**Display Font:** `Barlow Condensed` (with `Be Vietnam Pro`, sans-serif fallback)
**Body Font:** `Be Vietnam Pro` (with system-ui, -apple-system, sans-serif fallback)
**Label/Mono Font:** `JetBrains Mono` (with ui-monospace, SFMono-Regular, monospace fallback)

**Character:** Tall, condensed uppercase archival stencil headlines paired with crisp, native-Vietnamese geometric body copy and strictly tabular monospace numerals for room codes, match clocks, FPS, and edition tags.

### Hierarchy
- **Display** (800, `26px–36px`, line-height `1.04`, tracking `0.02em`): Top-left `FLUFFY BRAWL 3D` brand plaque and Match-Over victory headline.
- **Headline** (800, `20px–22px`, line-height `1.08`, tracking `0.015em`): Primary rail headers (`VÀO SÀN ĐẤU`, `DANH SÁCH THÚ`, `BẮT ĐẦU CHIẾN!`).
- **Title** (700–800, `18px–20px`, line-height `1.08`): Stackable box titles (`NEMO CORGI`, `TÀU NGẦM ĐẮM`), shelf headers (`KỆ THÚ BÔNG`), and HUD player name.
- **Body** (600–700, `11px–14px`, line-height `1.4`): Vietnamese descriptions, tactical tips, input values, player names, and control legends.
- **Label / Mono Spec** (700, `10px–11px`, tabular numerals): Room codes, match countdown clock, round counter, FPS readout, edition numbers (`MẪU 01`), and arena codes (`SÀN 01`).

### Named Rules
- **The Diacritic-Breathing Rule.** Keep `Barlow Condensed` at weight `700–800` and line-height `≥ 1.04` (never `900` at small sizes) so stacked Vietnamese diacritics (`Ệ`, `Ộ`, `Ầ`, `Ư`, `Ờ`) stay crisp and unclogged.
- **The Honest-Mono Rule.** Use `JetBrains Mono` strictly for machine/numeric data (room codes, timers, FPS, edition tags, keycaps), never as decorative body copy.

## Layout

Desktop (`≥ 768px`) enforces a strict 70/30 open-stage split: the left/center arena stays completely clear for live 3D warmup movement, framed only by the compact top-left brand plaque, slim utility controls, and a single-line bottom-left keycap strip. The right-docked Archive Rail occupies a fixed `408px` column (`20px` left pull-gutter so selected boxes can slide `-14px` left without clipping) and collapses to a slim vertical right-edge pull-tab on demand.

Mobile (`< 768px`) stacks vertically while preserving stage visibility: the compact brand plaque and utility bar anchor at the top, the middle `~42–44%` remains completely open to the live 3D arena, and the Archive Rail docks at the bottom (`max-h-[54vh]`) with zero horizontal overflow (`scrollWidth === innerWidth`). In-Room Lobby pins the `Bot AI` and `Vòng` settings slip directly above `BẮT ĐẦU CHIẾN!` outside the scroll container so every launch control is immediately visible at `1440×900`. In-Match HUD uses a `grid-cols-[1fr_auto_1fr]` top bar for mathematically dead-center scoreboard alignment.

## Elevation & Depth

Depth combines physical material layering (recessed dark shelf pockets behind edge-to-edge kraft stacks) with soft, multi-layered realistic shadows. Flat resting boxes inside a shelf sit flush (`box-shadow: none`) until pulled out, at which point they lift in z-index and cast a directional soft shadow across neighboring boxes.

### Shadow Vocabulary
- **Resting Box** (`0 10px 26px rgba(13, 13, 13, 0.26), 0 2px 6px rgba(13, 13, 13, 0.18)`): Standalone floating cardboard plaques, top action box, and shelf outer frame over the 3D ocean canvas.
- **Pulled Drawer** (`8px 14px 28px rgba(13, 13, 13, 0.42), 0 3px 10px rgba(13, 13, 13, 0.24)`): Active selected plushie or arena box slid horizontally (`-14px` desktop / `-6px` mobile) out of the recessed shelf.
- **Tissue Slip** (`0 12px 32px rgba(13, 13, 13, 0.28), 0 2px 8px rgba(13, 13, 13, 0.14)`): Floating tissue-white HUD scoreboards, player telemetry tags, and controls slips.

### Named Rules
- **The Zero-Hard-Offset Rule.** Never use cartoon zero-blur offset shadows (`0 4px 0 #1f2430`) or heavy text strokes; all elevation uses diffused multi-layer shadows.

## Shapes

Every container reflects folded cardboard and cut paper stock: crisp, architectural corners (`3px` on cards/buttons/inputs, `2px` on inner pills/keycaps/gauges, `0px` on flush shelf slots) framed by `1.5px solid #0D0D0D` ink hairlines.

Two signature geometric motifs anchor the system:
1. **The Top-Center Finger-Pull Notch:** A `26×10px` semi-circular ink cutout (`border-radius: 0 0 999px 999px`) centered on the top seam — reserved exclusively for stackable Plushie Boxes and Arena Boxes.
2. **The Right-Edge Colorway Swatch Column:** An `11px`-wide vertical flex stack of 4 solid pigment chips separated by `1px` ink rules on the right edge of collector boxes, headers, and player telemetry slips (never implemented as a thick colored CSS `border-left` or `border-right`).

## Components

### Buttons
- **Shape:** Crisp architectural rectangle (`3px` radius, `1.5px solid #0D0D0D` border).
- **Primary (`archive-btn-ink`):** Stark ink `#0D0D0D` fill with tissue-white `#F6F6F6` condensed uppercase text and warm `#D07A3A` leading icon (`padding: 8px 14px`).
- **Hover / Focus:** Subtle `-1px` vertical lift with soft shadow (`0 6px 16px rgba(13, 13, 13, 0.22)`) and high-contrast `2px solid #0D0D0D` focus-visible ring (`2px` offset).
- **Secondary (`archive-btn-tissue` & `archive-btn-board`):** Tissue-white or kraft-board surfaces with stark ink text for utility toggles, Join action, and Copy Code / Invite Link buttons.
- **Disabled:** Solid `disabled-kraft` (`#C7B29E`) background with `disabled-ink` (`#2E2219`) text and border.

### Cards / Containers
- **Corner Style:** Tight folded-board corners (`3px` standalone; `0px` inside flush shelves).
- **Background:** Fibrous kraft paperboard raster (`kraft-board.png`) for closed/structural containers; crinkled tissue paper raster (`tissue-paper.png`) for opened/active telemetry slips.
- **Shadow Strategy:** Soft resting box or tissue slip shadows; zero nested cards (use `1px` ink hairlines inside containers).
- **Internal Padding:** `10px–16px` disciplined rhythm with `1px` hairline horizontal dividers (`rgba(13, 13, 13, 0.25)`).

### Inputs / Fields
- **Style:** `1.5px solid #0D0D0D` ink stroke, `#F6F6F6` fill, `3px` radius, `4px 10px` padding, high-contrast dark placeholder (`rgba(26, 20, 15, 0.72)`).
- **Focus:** Pure `#FFFFFF` fill with subtle `2px` ink halo (`rgba(13, 13, 13, 0.2)`).

### Navigation / HUD Strips
- **Style:** Un-notched tissue-white utility buttons at top-left, mathematically centered `grid-cols-[1fr_auto_1fr]` HUD scoreboard at top-center (inverting the local player chip in `#0D0D0D` with `#D07A3A` ring), un-notched upper-center countdown stamp clear of arena nametags, and `12px`-tall segmented 4-quarter Stamina & KO bars at bottom-left.

### Stackable Collector Box & Recessed Shelf
The signature interaction of the system: an edge-to-edge column of kraft boxes seated inside a `#16110E` dark recessed shelf pocket. Each box carries a top-center finger-pull notch, condensed Vietnamese title + tagline, fine one-line ink SVG silhouette, truthful Vietnamese colorway/edition footer, and a 4-chip right-edge swatch column. Clicking a box smoothly slides it left (`translateX(-14px)` desktop / `-6px` mobile) while flipping its surface to crinkled tissue paper and revealing the dark shelf pocket behind it.

## Do's and Don'ts

### Do:
- **Do** keep the live 3D warmup arena unobstructed (~70% open on desktop, top ~42–44% open on mobile) and mark every interactive panel container with `.ui-surface` so UI clicks never pass through to 3D punch/move handlers.
- **Do** reserve the semi-circular finger-pull notch exclusively for stackable Plushie Boxes and Arena Boxes inside a recessed shelf wall.
- **Do** use custom one-line ink SVG silhouettes (`AnimalSilhouette`, `WeaponGlyph`) and `lucide-react` icons across all UI surfaces.
- **Do** pair `kraft-board.png` and `tissue-paper.png` seamless raster textures with truthful Vietnamese copy and tabular `JetBrains Mono` readouts.
- **Do** keep `Bot AI` and `Vòng` settings pinned above the Match Launch CTA in the In-Room Lobby and keep HUD Stamina/KO bars at `12px` height with quarter tick marks.

### Don't:
- **Don't** place micro eyebrow/kicker labels above headings; lead with the heading and place edition/colorway metadata inline or underneath.
- **Don't** stamp finger-pull notches onto non-box chrome (brand header, room code header, tissue slips, HUD scoreboards, or countdown banners).
- **Don't** use thick colored `border-left` / `border-right` stripes (`> 1px`), cartoon zero-blur offset shadows (`0 4px 0 #1f2430`), text strokes, or emoji icons.
- **Don't** invent fake per-character physics stats (`WT`/`SPD`) or mix untranslated English labels (`Scroll`, `AMBER / CREAM`) into Vietnamese UI surfaces.
- **Don't** hide disabled buttons behind low opacity over kraft board or leave hollow background gaps between stacked shelf boxes.
