# Restoring HEIST.

Archived 2026-11-30 because playtesting found it too complicated. Nothing was deleted: the whole game,
its tests and docs are in this folder, and its website pieces are saved here.

1. `git mv archive/heist heist`
2. `git mv heist/restore/heist-ci.yml .github/workflows/heist.yml`
3. Paste `heist/restore/site-card.html` back into `site/index.html`, after the STARSTRUCK. card.
   (The site's cards were redesigned on 2026-12-01. Copy a current card and reuse the words from
   `site-card.html`; it also needs `site/cards/heist.webp` and `heist-play.webp`.)
   (The site's cards were redesigned on 2026-12-01. Copy a current card and reuse the words from
   `site-card.html`; it also needs `site/cards/heist.webp` and `heist-play.webp`.)
   (The site's cards were redesigned on 2026-12-01. Copy a current card and reuse the words from
   `site-card.html`; it also needs `site/cards/heist.webp` and `heist-play.webp`.)
4. In `.github/workflows/pages.yml`, add the build step and the copy line:

   ```yaml
   - name: Build HEIST.
     working-directory: heist
     run: npm ci && npx vite build
   ```

   ```bash
   cp -r heist/dist _site/heist
   ```

5. Put HEIST. back in the root README, `studio/GAME_CATALOG.md`, `studio/README.md`, and the VS Code
   workspace.

Player saves live in each browser under the game's own key, so they survive archiving.
