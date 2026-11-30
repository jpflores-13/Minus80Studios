# Changelog

All dates are build order, not calendar order (this game was built in one continuous session).

## Unreleased

### Changed (2026-11-30, after playtesting)

- DIVE works by touch for the first time (hold to swim, photo and sample buttons). It had no touch
  controls before. Pause buttons and R to restart everywhere; keyboard control for RECONSTRUCT.
- Playable tutorials for DIVE, ONE DROP and RECONSTRUCT, skippable, replayable from HOW TO PLAY.
- One-line briefings, picture-based "FIND" card, short results.
- New art: painted animals, diver, ice ceiling, sea floor, light, bubbles, polaroids, eyepiece view.
- Animals appear sooner and the microscope field is larger.
- Quick key presses no longer skip menu rows.

- Project scaffold matching the studio's standard tooling (Phaser, TypeScript, Vite, Vitest, ESLint,
  Prettier) and shared UI/audio/progress conventions.
- ONE DROP's pure engine: weighted spawn tables, the four-category classification
  (target/non-target/artifact/unknown), combo scoring, and honest-uncertainty documentation, fully unit
  tested.
- A standalone, playable ONE DROP arcade scene with title, scale select, results, and pause.
- DIVE's pure engine (wildlife wander/alert/flee, photo scoring, disturbance tracking, one water sample
  per expedition) and its scene, connected so a DIVE's collected sample determines the following ONE
  DROP round's scale.
- RECONSTRUCT, reusing the ONE DROP engine for the molecular scale's stationary particle set, with its
  own particle-picking presentation and an explicitly illustrative structure reveal.
- The Discovery Journal and six Scientific Mysteries, each citing real sources where one exists, with
  Mystery 1 built so honest uncertainty about leopard seal mating is the only correct call.
- The full seven-expedition campaign, threading a `campaignIndex` through DIVE/ONE DROP/RECONSTRUCT,
  pause, retry, and results, ending in a campaign ending scene with Dr. Kienle's real credit.
- Endless Expedition (ONE DROP rounds cycling every scale with rising difficulty) and a More screen to
  keep the title menu short.
- A Settings & Accessibility screen (sound, volume, music, reduced effects, large text, relaxed
  microscopy, controls summary).
- This documentation set.
- Per-species code-drawn sprites (`src/render/art.ts`) for ONE DROP's organisms and DIVE's wildlife,
  replacing plain colored circles shared by every specimen of a kind. Real organisms (copepod, krill and
  krill larva, diatom, dinoflagellate, ciliate, labelled bacterium, virus-like particle, and the five DIVE
  species) get a shape grounded in a real distinguishing feature; artifacts and "unknown" particles stay
  deliberately abstract. The existing kind-color coding (target/non-target/artifact/unknown) and DIVE's
  mood border are both kept as an added cue on top, not replaced.
- Fixed overlapping/overflowing text in the Discovery Journal (long entries could run far past the
  bottom of the screen with no fix at all), the campaign ending screen (the "RESEARCHER CREDIT" header
  overlapped the text below it, and its menu sat partly off the bottom of the canvas), and several
  mystery/results/expedition-intro screens that could overlap under the largeText accessibility setting.
  Text blocks now stack off each other's measured height instead of a guessed fixed offset, with a
  scale-down fallback where content length is genuinely unbounded.
- Fleshed out Antarctic Expedition's card illustration on the studio hub page (`../site/index.html`) to
  match the level of detail on HEIST's and RIDGERUNNER's cards: a submerged ice floe, light shafts, a
  pair of krill, a seal with flippers and a tail fluke, and a bubble trail down to the magnified drop,
  whose three particles are now a tiny copepod, diatom, and unknown rather than plain dots.
