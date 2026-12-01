import Phaser from 'phaser';
import { music } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { saveProgress } from '../config/progress';
import { CLOSING_LINE, DID_YOU_KNOW, ENDING_PAGES } from '../content/science';
import { drawBackdrop } from '../render/backdrop';
import { announce } from '../ui/announce';
import { Button } from '../ui/Button';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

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
    this.cameras.main.setBackgroundColor(PALETTE.ink);
    music.setMood('title');
    drawBackdrop(this);
    saveProgress({ seenEnding: true });
    addCenteredText(this, this.scale.height - 30, '▸', TEXT_STYLES.title);
    this.input.on('pointerup', (_p: unknown, over: unknown[]) => {
      if (over.length === 0) this.next();
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) =>
      e.key === 'Escape' ? this.scene.start('Title') : this.next(),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.input.keyboard?.removeAllListeners(),
    );
    this.next();
  }

  /** The next screen, or (step 0) the same one again. */
  private next(step = 1): void {
    for (const i of this.items) i.destroy();
    this.items = [];
    const { width, height } = this.scale;
    this.page += step;
    if (step) this.more = false;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.items.push(o);
      return o;
    };
    if (this.page === 0) {
      add(
        addCenteredText(this, height / 2, DID_YOU_KNOW, {
          ...TEXT_STYLES.display,
          fontSize: '72px',
        }).setStroke('#14201a', 12),
      );
      announce(DID_YOU_KNOW);
      return;
    }
    const p = ENDING_PAGES[this.page - 1];
    if (p) {
      if (this.more) add(this.add.rectangle(0, 0, width, height, PALETTE.ink, 0.86).setOrigin(0));
      add(
        addCenteredText(this, this.more ? 64 : 110, p.title, {
          ...TEXT_STYLES.title,
          color: PALETTE.textGold,
        }).setStroke('#14201a', 9),
      );
      if (!this.more) {
        add(
          addCenteredText(this, 230, p.lead, {
            ...TEXT_STYLES.title,
            fontSize: '38px',
            align: 'center',
            wordWrap: { width: 940 },
          }).setStroke('#14201a', 9),
        );
        add(
          this.add
            .image(width / 2, 430, 'moss-0')
            .setScale(5)
            .setRotation(-0.3),
        );
        const b = new Button(this, width / 2, height - 110, 300, 72, 'LEARN MORE', () => {
          this.more = true;
          this.next(0);
        });
        this.items.push(b.bg, b.label);
      } else {
        const body = add(
          this.add
            .text(width / 2, 120, p.body.join('\n\n'), {
              ...TEXT_STYLES.body,
              lineSpacing: 5,
              wordWrap: { width: Math.min(940, width - 160) },
            })
            .setOrigin(0.5, 0),
        );
        let y = body.y + body.height + 20;
        for (const ref of p.research ?? []) {
          const r = add(
            this.add
              .text(width / 2, y, ref.url ? `${ref.label}\n${ref.url}` : ref.label, {
                ...TEXT_STYLES.small,
                color: PALETTE.textDim,
                align: 'center',
                wordWrap: { width: 1000 },
              })
              .setOrigin(0.5, 0),
          );
          y += r.height + 10;
        }
      }
      announce(`${p.title}. ${p.body.join(' ')}`);
      return;
    }
    if (this.page === ENDING_PAGES.length + 1) {
      add(
        addCenteredText(this, height / 2 - 30, CLOSING_LINE, {
          ...TEXT_STYLES.title,
          color: PALETTE.textGold,
        }).setStroke('#14201a', 9),
      );
      add(addCenteredText(this, height / 2 + 90, '-80', TEXT_STYLES.display));
      announce(CLOSING_LINE);
      return;
    }
    this.scene.start('Title');
  }
}
