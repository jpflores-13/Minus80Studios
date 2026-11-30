# Changelog

All notable changes to this project. Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Changed (2026-11-30, after playtesting)

- A playable tutorial in level 1 (skippable; HOW TO PLAY replays it). The first level starts right away.
- Far less text: one-line briefings, picture-first HUD, short results, LEARN MORE in the ending.
- Painted maps (meadows, roads, creek, beach, cloud shadows) and sprites redrawn at 8x.
- Bigger touch buttons. Quick key presses no longer skip menu rows.

### Added

- A "Did You Know?" fact now shows on every level results screen, win or lose.
- A new **Reusables program** action (levels 3–5): switch a neighbourhood to reusable containers
  instead of disposable ones, cutting its litter for the rest of the level.
- A small school of fish now swims in the ocean. As more litter escapes than the level's goal
  allows, they get sadder (X-eyed) — a visual cue, not a measured ecological claim.
- **Accessibility** (Settings & Accessibility): relaxed mode (half-speed water, auto-pause when rain starts), large
  text, full keyboard play with Tab/arrows and Enter, screen reader announcements, number keys on the ending's
  buttons, and dark outlines on litter and GPS bottles. See docs/ACCESSIBILITY.md.

### Fixed

- Tool cards no longer overlap: icon on top, name underneath, count in a corner badge (the trash trap icon used to
  cover its own name).
- Messages moved to the top right so they no longer cover places and equipment along the bottom of the map.

- Long forecasts no longer run under the HOME button, and tool names fit on the cards with six tools.

- Tapping a place always shows what it is (before, it only did when the GPS tool wasn't selected), and the
  tap area is much bigger.

### Added

- Place info cards explain each kind of place in plain words, plus a map key and "Tap a place to learn about it"
  hints until you've tapped one.

### Added (Android and tablets)

- FULL SCREEN option on the title menu where the browser supports it (Android, tablets, desktop), which
  also locks phones to landscape.
- Web app manifest, so "Add to Home screen" opens the game full screen and sideways.

### Added

- On-screen FLOW ARROWS and GPS TRAILS buttons, larger tap targets, and a rotate-your-phone message.

## [0.3.0] - 2026-11-19

### Added

- Full five-level campaign: The Neighborhood, Two Rivers, Storm Warning, The Bottleneck, Everything Flows Somewhere.
- GPS research bottles: release them while scouting and watch their pink trails (and where they get stuck).
- Storm-drain filters, floating booms (click to flip direction), cleanup crews, and bank snags that hold
  litter until high water washes it loose.
- Weather with forecasts: light rain, moderate rain, and storms. Paved areas respond more than parks.
- Level briefings, level select with unlocks and best scores, and a "Did you know?" ending that links to the
  real NC State / NC Sea Grant research.
- Minus 80 Studios splash, title menu, synthesized sound (water, birds, rain), mute and volume, reduced effects, HOME buttons.
- Dev-only balancing panel (backtick key).
- Tests for every new mechanic, plus balance checks for all five levels.

## [0.2.0] - 2026-11-19

### Added

- Level 1, The Neighborhood: a complete Investigate → Deploy → Release the Flow → Results loop.
- Pure, tested systems: waterway network, litter ledger (one state per item plus audit history), seeded fixed-step
  transport simulation, equipment inventory and placement rules, scoring and stars.
- Trash bins (prevention) and trash traps (finite capacity, partial channel coverage); drag-and-drop and
  click-to-place; repositioning during deployment; placing remaining equipment mid-flow.
- Pause, ×3 speed, restart, flow-direction overlay, qualitative source inspection.
- Balance tests: multiple winning strategies, some losing ones, three stars achievable.
- SCIENCE.md built from the three provided sources; LEVEL_DESIGN.md and ENDING_SEQUENCE.md.

### Changed

- Click-to-intercept sandbox replaced. `ASSET_ATTRIBUTION.md` renamed to `ASSET_CREDITS.md`.

## [0.1.0] - 2026-11-19

### Added

- Project foundation: Phaser 4.2.1, TypeScript 6 (strict), Vite 8, Vitest, ESLint, Prettier, GitHub Actions CI.
- Boot → Title → Play scenes with code-generated placeholder art.
- River sandbox: placeholder plastic debris drifts with a placeholder current profile; click/tap to intercept, with a running tally.
- Centralized gameplay tuning in `src/config/tuning.ts`.
