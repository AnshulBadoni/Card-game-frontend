# Gang Mode frontend update

This update redesigns the existing Gang Mode frontend while preserving the current backend API and authoritative simulation.

## Included

- Campaign HQ layout with district groupings, stage nodes, unlock/clear states, best-wave labels, and a stage briefing.
- Stage briefing with wave count, base integrity, starting energy, hostile archetypes, rewards, and optional objective.
- Squad preparation with six-card selection, role composition counts, owned-character roster, and auto-select.
- Street battlefield presentation using the existing stage background and subtle lane/placement overlays.
- Friendly-unit and enemy inspection cards.
- Placement hover/range preview, blocked/special tile indicators, projectile rendering, combat event text, boss warning, and wave banner.
- More compact responsive HUD and deployment panel.
- Existing keyboard shortcuts, pause/resume, 1x/2x speed, ability activation, result/reward flow, and match reconnect remain wired to the existing API.
- Match polling interval changed from 300ms to 500ms; movement still interpolates visually between authoritative snapshots using CSS transitions.

## Animation fallback strategy

The frontend keeps the animation URLs returned by the backend/admin configuration. If an enemy animation URL fails to load, the image falls back to the existing frontend assets:

- `/heros/animations/h1_walking.gif`
- `/heros/animations/h1_punch.gif`

Friendly units also fall back to those same existing assets if a configured card animation fails. Enemy sprites are horizontally flipped so they face toward the player's base.

When new enemy/character animations are ready, upload them to the configured media storage and set their URLs in the Gang admin configuration. No battlefield component rewrite should be required.

## Existing limitations intentionally preserved

- Combat, wave timing, damage, energy, rewards, stage unlocks, and match state remain backend-authoritative.
- No new server-side combat mechanics were introduced in this UI-only pass. In-match character upgrades, a one-use emergency defense, manual enemy targeting, and new boss phases require explicit backend model/simulation/API work before they can be safely exposed in the UI.
- The current supplied frontend archive contains the two friendly GIFs and one street background. Some enemy animation URLs configured by the backend are not present in this archive; the runtime fallback handles those missing files.

## Build validation

The modified TSX files passed TypeScript transpilation/syntax validation. A full `npm run build` could not be completed in this environment because dependency installation was incomplete (the package registry request timed out and required `@types` packages were unavailable). Run `npm install` and `npm run build` in the project environment before deploying.
