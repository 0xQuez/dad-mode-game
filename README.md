# Dad Mode

A 3D spatial packing puzzle inspired by Christian's dad and his approach to efficiency. V1 is the **dishwasher**: load every dish, press **Start Wash**, and get a **Passable** or **Dad-Approved** verdict with a "Why?" breakdown.

Sloppy packing still passes for modest points. Elegant packing (tipping cookware on its side, putting plates and glasses on the top rack, nesting a bowl inside an upside-down saucepan, keeping the spray wand clear) earns a 1.0x to 3.0x multiplier.

Runs in desktop and mobile browsers from a single link. Purely client-side (`localStorage` progress, synthesized Web Audio SFX, and a procedural lobby music loop — see `src/audio/MUSIC.md`).

## Status

- **M1:** Vite + React 19 + TypeScript + Three.js / React Three Fiber scaffold and pure-TypeScript 1.25 cm voxel spatial & scoring engine (`src/engine/`).
- **M2 + M3 (current):** Playable 3D dishwasher scene (`src/scene/`), procedural parametric dish meshes with Voxel X-Ray toggle, animated roll-out racks, desktop + mobile sticky-ghost + explicit **Place** controls (`src/ui/`), Start Wash spin/jam loop, Wash Results modal with `"Why?"` breakdown, 5 levels all with verified Passable & Dad-Approved (85+) solutions, `localStorage` persistence, and synthesized Web Audio SFX (`src/audio/sfx.ts`).
- **M4 (next):** Verification & Vercel deploy.

## Controls

- **Orbit / Zoom:** 1-finger or left-drag orbits, pinch/wheel zooms when no dish is selected.
- **Place a dish:** Tap any dish in the tray (or tap a placed dish in 3D) to enter Placement Mode. Drag on the active rack to move the sticky ghost, then tap **Place** (`Enter` / `Space`).
- **Orient:** `Rotate` cycles the dish through its natural poses (`R`, `E` or right-click; `Q` or `Shift+R` to go back). The `X / Y / Z` ±90° controls are under `Fine-tune`. `Switch Rack` (Bottom / Top, `Tab`), `Remove` (`Backspace`/`Delete`), `Cancel` (`Esc`).
- **Camera & X-Ray:** `3/4` (`1`), `Top` (`2`), `Side` (`3`), and `X-Ray` to inspect the live 1.25 cm voxel shells & hollow cavities.

## Develop

```bash
npm install
npm run dev
npx vitest run
npx tsc --noEmit
npm run build
```