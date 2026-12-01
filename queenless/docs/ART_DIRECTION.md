# Art Direction — Queenless

## Mood

A warm, sunlit storybook nest. Earthy browns and honey golds, rose and sky accents for flowers, nothing clinical
or diagrammatic — this should read as a cozy little world, not a simulation dashboard.

## Placeholder art specs (generated in `src/render/art.ts`)

| Asset              | Logical size (px)            | Notes / commission requirements                                                                                                                             |
| ------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bee, per character | 36×34, from above, facing up | `bee-<character>-0/1` (two wing frames) in that character's fur colour, plus `bee-0/1` for unnamed workers. Not tinted at runtime; rotated to face its path |
| Flower             | 40×40, top-down              | `flower-rose`, `flower-sky`, `flower-violet`; scales with the site's resource level                                                                         |
| Brood cell         | 36×38                        | Wax cell with a larva; scales with brood level                                                                                                              |
| Debris pile        | 34×34                        | Scales with debris level                                                                                                                                    |
| Storage / honeypot | 48×50                        | One per colony, shown at 1.4x                                                                                                                               |
| Ground             | 1400×1100 world              | Painted at run time by `src/render/meadow.ts`, from the level's site positions                                                                              |

Sprites are drawn at 8x their logical size (`src/ui/hires.ts`) with a 1 px outline margin, and the level
camera zooms 2x.

Everything renders with Phaser's default smoothing (no `pixelArt: true`); the storybook look favours soft shapes
over crisp pixels.

## Palette (`src/config/gameConfig.ts`)

Night `#241a10`, earth `#5a3f28`, earth light `#7a5a3a`, moss `#7a9b5c`, moss dark `#4f6a3c`, honey `#e8b84b`,
honey light `#f6d98a`, amber `#d98e3f`, cream `#f6ead0`, ink `#1a120a`, rose `#d97a7a`, sky `#8fb9d0`.

Each named character has its own fur colour (`accent` in `src/content/characters.ts`): Buzzby honey, Pollen
honey light, Dash amber, Bumble moss, Stinger rose, Queenie an understated tan (`#b89a6e`) — deliberately the
least eye-catching of the six, matching her design as "easy to overlook."

## Principles

- **Readable at a glance, even while moving.** Site state (how full a flower is, how clean a cell is) reads
  through scale and opacity, not just colour, so it still communicates under colour-blind simulation.
- **The queen's absence is felt, not shown.** There is no "queen" sprite in the simulation to begin with — queen
  loss is communicated through the `queenLost` screen flash, the dusk that follows, the announcer, and the music/behavior shift, not a
  character leaving the scene. Don't add a literal queen sprite; it would contradict the science (see
  `docs/SCIENCE.md`).
- **Respect reduced motion.** The reproductive-activation sprite shimmer and the screen shake/flash on
  disturbances and queen loss both check `progress().reducedEffects` before playing.
- **Original or licensed only.** Log everything in `ASSET_CREDITS.md` the same commit it's added.
