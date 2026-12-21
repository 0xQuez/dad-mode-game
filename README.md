# Dad Mode

A 3D spatial packing puzzle inspired by Christian's dad and his approach to efficiency. V1 is the **dishwasher**: fit the whole load, press **Start Wash**, and get a **Passable** or **Dad-Approved** verdict with a "Why?" breakdown.

Sloppy packing still passes for modest points. Elegant packing (tipping pots on their side, putting plates on the top rack, nesting a bowl under an upside-down saucepan, keeping the spray wand clear) earns a 1.0x to 3.0x multiplier.

Runs in desktop and mobile browsers from a single link. No app store, no backend; progress is saved in `localStorage` (M2+).

## Status

- **M1 (this commit): engine.** Vite + React + TypeScript + Three.js / React Three Fiber scaffold and the pure-TypeScript spatial and scoring engine, with tests.
- M2 (next): playable 3D scene, desktop drag and mobile sticky-ghost + **Place** controls, wash animation and Why? panel.
- M3: Vercel deploy and polish.

## Architecture

The hybrid design: smooth 3D meshes in the browser, and a fine voxel "brain" underneath that is the single source of truth.

`src/engine/` is pure TypeScript with **zero Three.js imports**, so it is unit-testable and reusable for V2 containers (car trunk, garage).

| File | Responsibility |
| --- | --- |
| `types.ts` | Domain types: container, racks, zones, archetypes, masks, placements, scores, levels |
| `voxelizer.ts` | Deterministic parametric voxelizer: `shellVoxels` + enclosed `cavityVoxels` per archetype and orientation, cached. Exports the exact dimensions (`ARCHETYPE_DIMS`) the renderer will use, so visuals and collision never drift |
| `voxelGrid.ts` | 1.25 cm `Uint8Array` occupancy grid, strict rack-interior checks, spray-wand clearance mask, lowest-valid-height gravity settle |
| `dishwasher.ts` | Container: bottom + top roll-out racks, spray-wand clearance, silverware basket, zone rules |
| `scoring.ts` | Passable vs Dad-Approved score, multiplier, "Why?" lines, spray-wand jam |
| `levels.ts` | Five V1 levels with verified reference solutions |
| `game.ts` | `Load`: `preview`, `place`, `remove`, `startWash` |

### Dimensions (cm, from the approved 3D mockup)

- Tub interior 54 × 50 × 60. Bottom rack floor y = 3.2, top rack floor y = 36.
- Spray wand plane y = 31.5; its clearance is a cylinder of radius 22.5 from y = 29.3 up to the top rack.
- Silverware basket on the right of the bottom rack: x 17.5–25.5, full depth, 10 cm tall.
- Saucepan radius 11, height 9.5, handle 13. Bowl radius 7.6, height 5.2. Dinner plate radius 10.6. Small plate radius 7.6.

### Rules

- **Perimeter:** handles and every other protruding part are part of the item's voxels. Every voxel must lie fully inside the rack interior; poking through walls, the floor, or the rack above is a hard block.
- **Spray wand:** a soft rule. Placement is allowed, the result carries `sprayWandBlocked: true`, and **Start Wash** fails with a jam explanation naming the item(s).
- **Settling:** an item drops to the *lowest* height where it fits. That makes nesting work both ways: drop an upside-down pot over a bowl, or slide a bowl under a pot that is already placed.
- **Nesting:** a guest earns credit only when it sits inside another item's *enclosed cavity*. A ramekin on a flat baking sheet gets none.
- **Score:** Dad Score = 0.35·volume + 0.30·zone + 0.25·nesting + 0.10·clearance. Multiplier = 1 + 2·DadScore/100. Ranks: It'll Do, Respectable (≥45), Nicely Done (≥65), Dad-Approved (≥85).

## Develop

```bash
npm install
npm run dev
npx vitest run
npx tsc --noEmit -p tsconfig.app.json
npm run build
```
