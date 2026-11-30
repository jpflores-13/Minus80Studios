# Minus 80 Studios

**Short indie games where science is the mechanic.**

Minus 80 Studios makes short (7–10 minute), visually compelling browser games inspired by real scientific discoveries
and the scientists who make them. The name nods to the -80 °C freezer, where every lab keeps its most precious samples.

## This folder

The studio's shared brain: vision, process, catalog, roadmap, and brand.

| Document                                           | What it covers                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| [STUDIO_VISION.md](STUDIO_VISION.md)               | Why we exist, what our games feel like, what we won't do                     |
| [DEVELOPMENT_PLAYBOOK.md](DEVELOPMENT_PLAYBOOK.md) | The scientist-to-game workflow, engineering standards, and release checklist |
| [GAME_CATALOG.md](GAME_CATALOG.md)                 | Every game: status, science partner, folder                                  |
| [ROADMAP.md](ROADMAP.md)                           | Studio-level milestones                                                      |
| [branding/](branding/)                             | Logos, typography, palettes, creative guidelines                             |

## Games

See [GAME_CATALOG.md](GAME_CATALOG.md) for the full table (status, science theme, scientist partner, dev port).
Nine games are live: Snail Assassin, Downstream!, OFF TARGET., DR. ANTI-CRISPR, STARSTRUCK., RIDGERUNNER.,
QUEENLESS, ANTARCTIC EXPEDITION and MUCK LIFE. HEIST. is archived in `archive/heist/`.

## Local workspace

```
~/Developer/Minus80Studios/           ← the monorepo (github.com/jpflores-13/Minus80Studios)
├── Minus80Studios.code-workspace   ← open this in VS Code
├── .github/workflows/             ← one CI workflow per game, plus a shared Pages deploy
├── site/                          ← the landing page that links every game
├── studio/  snail-assassin/  downstream/  off-target/  dr-anti-crispr/  starstruck/
│   ridgerunner/  queenless/  antarctic-expedition/  muck-life/  archive/heist/
```
