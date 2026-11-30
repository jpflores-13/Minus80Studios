import Phaser from 'phaser';
import { cellStage } from '../render/cellStage';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { saveProgress } from '../config/progress';
import { CLOSING_LINE, DID_YOU_KNOW, ENDING_LINES, ENDING_PAGES } from '../content/science';
import { announce } from '../ui/announce';
import { Button } from '../ui/Button';
import { firstIdea } from '../ui/shorten';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

// The ending: the arcade lines, a "DID YOU KNOW?" title card, the pages from content/science.ts
// (with their real, checked references), then the closing card.
export class EndingScene extends Phaser.Scene {
  private page = -1;
  private more = false;
  private items: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Ending');
  }

  create(): void {
    this.page = -1;
    this.items = [];
    this.cameras.main.setBackgroundColor(PALETTE.night);
    cellStage(this);
    saveProgress({ seenEnding: true });
    addCenteredText(this, this.scale.height - 28, '▸', TEXT_STYLES.title);
    this.input.on('pointerup', (_p: unknown, over: unknown[]) => {
      if (over.length === 0) this.next();
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) =>
      e.key === 'Escape' ? this.scene.start('Title') : this.next(),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.input.keyboard?.removeAllListeners(),
    );
    sound.playSong('title');
    this.next();
  }

  private next(step = 1): void {
    for (const o of this.items) o.destroy();
    this.items = [];
    this.page += step;
    if (step) this.more = false;
    const { width, height } = this.scale;
    const add = (o: Phaser.GameObjects.GameObject) => this.items.push(o);

    if (this.page === 0) {
      add(this.add.image(width / 2 - 120, height * 0.32, 'ace-idle').setScale(9));
      add(this.add.image(width / 2 + 120, height * 0.34, 'gene').setScale(5));
      ENDING_LINES.forEach((l, i) =>
        add(
          addCenteredText(this, height * 0.58 + i * 60, l, {
            ...TEXT_STYLES.title,
            color: i ? PALETTE.textMint : PALETTE.textGold,
          }),
        ),
      );
      announce(ENDING_LINES.join(' '));
      return;
    }

    if (this.page === 1) {
      add(
        addCenteredText(this, height / 2, DID_YOU_KNOW, {
          ...TEXT_STYLES.display,
          fontSize: '72px',
          color: PALETTE.textGold,
        }),
      );
      announce(DID_YOU_KNOW);
      sound.play('power');
      return;
    }

    const p = ENDING_PAGES[this.page - 2];
    if (p) {
      add(
        addCenteredText(this, 76, p.title.toUpperCase(), {
          ...TEXT_STYLES.title,
          fontSize: '36px',
        }),
      );
      const bodyY = this.more && p.research ? height * 0.42 : height / 2;
      add(
        addCenteredText(this, bodyY, this.more ? p.body.join('\n\n') : firstIdea(p.body[0] ?? ''), {
          ...(this.more ? TEXT_STYLES.body : { ...TEXT_STYLES.title, fontSize: '34px' }),
          align: 'center',
          wordWrap: { width: 980 },
          lineSpacing: 6,
        }),
      );
      let spoken = `${p.title}. ${p.body.join(' ')}`;
      if (this.more && p.research?.length) {
        const refLines = p.research.map((r) => r.label).join('\n');
        add(
          addCenteredText(this, height * 0.74, refLines, {
            ...TEXT_STYLES.small,
            fontSize: '16px',
            color: PALETTE.textMint,
            align: 'center',
            wordWrap: { width: 980 },
            lineSpacing: 4,
          }),
        );
        spoken += ` Sources: ${p.research.map((r) => r.label).join('. ')}.`;
      }
      if (!this.more) {
        const b = new Button(this, width / 2, height - 110, 260, 64, 'LEARN MORE', () => {
          this.more = true;
          this.next(0);
        });
        this.items.push(b.bg, b.label);
      }
      announce(spoken);
      return;
    }

    if (this.page === ENDING_PAGES.length + 2) {
      add(
        addCenteredText(this, height / 2 - 40, CLOSING_LINE, {
          ...TEXT_STYLES.title,
          color: PALETTE.textGold,
        }),
      );
      add(
        addCenteredText(
          this,
          height / 2 + 40,
          'Produced by Minus 80 Studios · Play the discovery.',
          TEXT_STYLES.hud,
        ),
      );
      add(
        addCenteredText(this, height / 2 + 100, '-80', {
          ...TEXT_STYLES.display,
          fontSize: '64px',
          color: '#f4f0ff',
        }),
      );
      announce(`${CLOSING_LINE} Produced by Minus 80 Studios.`);
      return;
    }
    this.scene.start('Title');
  }
}
