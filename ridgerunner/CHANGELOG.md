# Changelog

All notable changes to this project. Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Changed (2026-11-30, after playtesting)

- Playable tutorials: walk, drink and follow the stream (level 1), and the tail raise (first level with
  a predator). The clock and the dens wait, both can be skipped, and HOW TO PLAY replays the first.
- Far less text: a moisture bar, a clock and a two-second level banner. The ending shows one idea per
  page with LEARN MORE.
- New art: each level is one painted valley (streams, moss, nurse logs, rock and firs), a wave-walking
  Moss, flowing water, ripples, better predators, rain, light shafts, and a painted dusk forest.
- Touch: one drag stick (also works with the mouse), a bigger TAIL button, bigger menu rows.
  Menus now work with a gamepad.

### Added (2026-12-01)

- An original tune (D dorian, 6/8), synthesized in code (`src/audio/`), with music on/off and volume in
  Settings and music on/off in the pause menu.

### Fixed (2026-12-01)

- The tail raise no longer draws a second, zigzag tail: Moss's own tail hooks up and waves. The walk
  cycle has 16 frames instead of 4 and follows the distance walked.

### Fixed (2026-11-30)

- The game ran faster on screens above 60 Hz.
- The last ending card could skip or repeat. Quick key presses no longer skip menu rows.

### Added

- Predators. Garter snake dens (`S`) on the overland routes of levels 3–5, and a Pacific giant
  salamander (`G`) lurking in level 5's last pool. Each one rests, shows a "!" warning, then strikes
  within its outlined reach. Getting caught ends the run ("CAUGHT BY A GARTER SNAKE" / "...GIANT
  SALAMANDER"), and easy mode stretches the warning. The difficulty bots route around them, and the
  star calibration still holds.
- Tail raise (SPACE or E, gamepad A, or the TAIL touch button), modelled on a torrent salamander's
  defence posture. Moss holds still with tail raised for 0.7s, fending off a strike that lands in
  that window, then needs 3.5s to recover. The HUD shows whether it's ready.
- An on-screen intro panel for each level. Level intros used to reach only screen readers.
- `docs/SCIENCE.md`: a predators section with what's checked (PNW-GTR-337) and what still needs a
  human (the AmphibiaWeb predator and defence lines).
- A painted backdrop (ridges, a tree line, a stream band, drifting fireflies) behind Title,
  Intro, Level Select and Settings, instead of a flat colour fill.
- Richer tile art: two stable-by-position variants each for forest floor, moss patches and
  clearings so the ground doesn't look like one tile repeated; animated water shimmer; grain and
  highlights on logs and rock barriers.
- A soft halo around Moss, and drifting ambient motes through the forest while it's not raining,
  on dry weather and in menus. All skip under Reduced Motion, same as the existing rain effect.
- All five campaign levels redesigned, much larger and spatially complex: real branching
  streams, two-watershed crossings, zigzagging barrier lanes and a wide rain-timed clearing,
  instead of single narrow corridors. Every level now fills the screen at the game's zoom
  instead of sitting in a sliver near the top (the previous maps were only 160-288px tall
  against a 720px-tall, 1.4x-zoomed canvas). Beyond the Divide's procedural generator was
  enlarged the same way. Difficulty now escalates deliberately from level 1 (a true tutorial)
  through level 5, validated with a scripted bot playthrough rather than asserted by eye.
- Moss redrawn: a longer, more clearly salamander-shaped body (a long sinuous spine, a
  distinctly wider head, four small splayed legs, a tapering tail), bigger expressive eyes, and
  a warmer colour palette, at both the in-level scale and the larger scale used on Title/Intro.
- Each level's terrain art now reflects a real Pacific Northwest setting instead of one
  undifferentiated forest look: shaded headwater forest with sword fern and heavy bigleaf-maple
  moss (levels 1-2), a drier upland past the stream's end (level 3), an open ridge crossing
  (level 4), and a wider, sunnier valley-bottom crossing (level 5). See docs/SCIENCE.md,
  "Backdrop / set-dressing notes," for exactly what's a cited real fact versus a labelled
  stylistic choice.

## [0.1.0] - 2026-11-22

### Added

- Initial build: the terrain/moisture/watershed engine, five hand-built levels (Little Creek
  through When It Rains), a seeded procedural "Beyond the Divide" endless mode with a
  reachability check on every generated map, the full scene set (Title, Settings, Level Select,
  Level, HUD, Pause, Results, Ending), and the scientific discovery ending.
- Accessibility: keyboard, gamepad and touch input; a reduced-motion toggle; a large-text toggle;
  an easier-moisture difficulty toggle; screen-reader announcements throughout.
