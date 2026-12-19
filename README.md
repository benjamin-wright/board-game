# Hex Duel

A small, deterministic single-player tactical battle for mobile browsers. One
character per side, one flat 5-by-5 axial hex board, no accounts or persistence.

## Run

Use Node.js 26.0+ and npm.

```sh
npm ci
npm run dev
```

Open the displayed local URL. To play on a phone on the same trusted network,
use the host machine's network address and Vite port. The development server
binds to all interfaces; do not expose it to an untrusted network.

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

Browser tests exercise touch interaction at 320, 375, and 390 pixel portrait
widths. The production site is the static `dist/` directory.

## Deployment

Deployments are handled by GitHub Actions. The built `dist/` directory is
rsynced over SSH to the hosting box.

| Workflow | Trigger | Target directory |
| --- | --- | --- |
| `.github/workflows/main.yml` | pushes to `main` | `board-game/` |

The workflow uses the `production` environment and expects the following
secrets to be configured manually:

- `SSH_HOST`
- `SSH_USER`
- `SSH_PASSWORD`

## Play

You are **P**, the opponent is **E**. You take the first turn.

- Tap P or **Move**, then an adjacent **+** hex to move once. Movement is optional.
- Select **Basic attack** or **Ranged ability**, then tap **E!**, the highlighted
  enemy target. Attacking ends the turn; you cannot move afterward.
- **Cancel selection** spends nothing and does not end the turn.
- **End Turn** passes, whether or not you moved.
- At zero health, the battle ends immediately. **Restart** restores everything,
  including cancelling a pending opponent turn.

Each character starts with 8 health and 4 mana, with no regeneration.
Basic attack deals 2 damage at distance 1 for no mana. Ranged ability deals 3
damage at distance 1 or 2 and costs 2 mana. Only the enemy can be targeted.
Disabled attacks have their reasons displayed below the controls.

The coordinates are axial `(q, r)`, each from 0 to 4: the rendered board is a
parallelogram. Distance is `(abs(dq) + abs(dr) + abs(dq + dr)) / 2`. Only the six
axial neighbors are adjacent. Starting positions are P at `(1, 2)` and E at
`(3, 2)`.

The opponent moves one legal hex toward you unless already adjacent, resolving
distance ties by ascending q then r. It then uses basic attack if possible,
otherwise a legal ranged ability, otherwise passes. No randomness is used.

## Implementation

TypeScript and Vite, with SVG hexes and native HTML controls. `src/game/` owns
immutable typed state, geometry, atomic command validation and opponent
decisions; it has no browser dependencies. `src/main.ts` submits commands,
manages selection and schedules the opponent. `src/board.ts` renders the board.
Health/mana, labels, symbols, focus outlines and live feedback complement color.
The complete board scales to portrait width; vertical scrolling is allowed.

Combat numbers are provisional and intentionally unchanged. Team activation,
classes, healing, collection, unlocks, persistence, terrain, networking, sound
and more sophisticated AI are future increments, not part of this version.

## First playtest observations

The initial deterministic battle is winnable without moving: use ranged ability
twice, then a basic attack after the opponent closes in. You finish with 4 health
and no mana. Passing every turn instead produces defeat on the fourth opponent
attack. This confirms the loop and the importance of acting, but also shows that
the starting setup does not require movement; movement engagement needs further
human playtesting. The approved numbers have not been changed.

In the managed browser, all 25 hexes fit at 320, 375, and 390 pixel widths with
no horizontal scrolling. At 320px a hex is about 38px wide, smaller than the
46px-high HTML controls; it is a usability constraint to revisit with physical
phone testing. Invalid input, cancellation, mana depletion, victory, defeat,
keyboard movement and restarting during a pending opponent turn were exercised.

The 16 engine/opponent tests and production build passed. The local Playwright
suite could not launch because its Chromium binary was missing and browser
installation was denied in this environment; managed-browser checks are not a
claim that the local touch regression suite passed. Dependency audit reported
no known vulnerabilities. Dedicated secret-scanning, coordinated review and
CodeQL validation tools were unavailable.