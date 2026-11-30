#!/bin/sh
# Copies the kit into every live game. Edit the files here, then run: sh studio/kit/sync.sh
# Games stay independent: each one builds from its own copy. kitConfig.ts is per-game and not copied.
cd "$(dirname "$0")/../.." || exit 1
for g in snail-assassin downstream off-target dr-anti-crispr starstruck ridgerunner queenless antarctic-expedition muck-life; do
  for f in keys tutorialLogic Coach fx mobile textScaling hires shorten; do cp "studio/kit/$f.ts" "$g/src/ui/$f.ts"; done
  (cd "$g" && npx prettier --write src/ui/keys.ts src/ui/tutorialLogic.ts src/ui/Coach.ts src/ui/fx.ts src/ui/mobile.ts src/ui/textScaling.ts src/ui/hires.ts src/ui/shorten.ts >/dev/null)
done
