# Playtesting

## Automated balance (every `npm test`)

`tests/bot.ts` autoplays each level. A slow bot (2.5 s, perfect aim) meets every objective. Two-star
targets are set near a more human bot (1.7 s, misses 15%). Real players should still decide.

| Level | Human-like bot | Two-star target | Avg pools on screen |
| ----- | -------------- | --------------- | ------------------- |
| 1     | ~2,800         | 2,600           | 4                   |
| 2     | ~8,400         | 8,000           | 10                  |
| 3     | ~7,500         | 7,000           | 8                   |
| 4     | ~8,600         | 7,500           | 6                   |
| 5     | ~10,500        | 10,000          | 11                  |
| 6     | ~11,500        | 11,000          | 11 (was 19)         |
| 7     | ~16,700        | 16,000          | 11 (was 19)         |

## Browser smoke tests (developer, headless Chrome)

Driven over the DevTools protocol with no runtime errors: splash → opening → Level 1 intro → Levels 1,
3, 5, 6 autoplayed with screenshots. Verified: smooth heatmap, ✓ repeats, combo/streak HUD, lateral
clusters, scan button state, the night-shift sky and "Lights out" beat, pools persisting at night, the
chemistry overlay, and the landing-page card. (An earlier version of this file said the ROI overlay was
checked by eye. It was not.)

## Bugs found by testing

- **Rapid key presses over-advanced menus and the ending** (3 presses → 11 steps). Root cause: Phaser
  4.2.1 re-delivering the same KeyboardEvent objects. Fixed with `installKeyDedupe`. The other studio
  games use the same Phaser version and may be affected.
- **Pools saturated at 100%** where roots overlapped. Fixed by making release gradient-limited and the
  local terms semi-implicit (see `SCIENCE_TO_GAMEPLAY.md`).

## Not yet done (needs humans)

- [ ] First-time players: can they explain the goal within 30 s of Level 1?
- [ ] Does Night Shift's twist land? Ask after the level: "What surprised you?"
- [ ] After the ending, can players say that growth mattered more than day/night?
- [ ] Phones (iOS Safari, Android Chrome): frame rate with 20+ visible regions in Level 7 and Rush.
- [ ] Screen-reader pass (VoiceOver, NVDA).
- [ ] Is Level 6 too busy? It is the densest by visible regions.

## Questions to ask testers

1. What were you doing? (Listen for "documenting/measuring" vs "collecting oxygen".)
2. Where did you expect the next glowing spot to appear, and why?
3. Did the artefacts feel fair?
4. Would you play O₂ RUSH again? Which mode?
