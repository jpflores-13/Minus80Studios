import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { saveProgress } from '../config/progress';
import { CLOSING_LINE, DID_YOU_KNOW, ENDING_PAGES, OPENING_LINES } from '../content/science';
import { comb } from '../render/meadow';
import { announce } from '../ui/announce';
import { Button } from '../ui/Button';
import { firstIdea } from '../ui/shorten';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

// The ending: the opening lines again, a "DID YOU KNOW?" title card, the pages from
// content/science.ts (with their real, checked references), then the closing card.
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
    comb(this);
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
      add(this.add.image(width / 2, height * 0.3, 'bee-queenie-0').setScale(7));
      OPENING_LINES.forEach((l, i) =>
        add(
          addCenteredText(this, height * 0.56 + i * 44, l, {
            ...TEXT_STYLES.title,
            fontSize: '28px',
            color: i === OPENING_LINES.length - 1 ? PALETTE.textGold : PALETTE.text,
          }),
        ),
      );
      announce(OPENING_LINES.join(' '));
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
      sound.play('reorganize');
      return;
    }

    const p = ENDING_PAGES[this.page - 2];
    if (p) {
      // Title, body and (sometimes) a research citation, each sized by its own real content —
      // one page's body runs to four long paragraphs, another's to two short ones. Fixed
      // fractions of the screen height (title at a constant Y, body at a constant 42%/50%,
      // citation at a constant 74%) assumed a roughly constant body length; top-anchoring each
      // block at the measured bottom of the one before it means a long page can't push its
      // body up into the title above it or its citation down off the bottom of the screen.
      const top = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle) =>
        this.add.text(width / 2, y, text, style).setOrigin(0.5, 0);

      const titleText = top(76, p.title.toUpperCase(), { ...TEXT_STYLES.title, fontSize: '34px' });
      add(titleText);
      const bodyText = top(
        titleText.getBounds().bottom + 28,
        this.more ? p.body.join('\n\n') : (p.lead ?? firstIdea(p.body[0] ?? '')),
        {
          ...(this.more ? TEXT_STYLES.body : { ...TEXT_STYLES.title, fontSize: '34px' }),
          align: 'center',
          wordWrap: { width: 980 },
          lineSpacing: 6,
        },
      );
      add(bodyText);
      let spoken = `${p.title}. ${p.body.join(' ')}`;
      if (this.more && p.research?.length) {
        const refLines = p.research.map((r) => r.label).join('\n');
        add(
          top(bodyText.getBounds().bottom + 24, refLines, {
            ...TEXT_STYLES.small,
            fontSize: '16px',
            color: PALETTE.textMoss,
            align: 'center',
            wordWrap: { width: 980 },
            lineSpacing: 4,
          }),
        );
        spoken += ` Sources: ${p.research.map((r) => r.label).join('. ')}.`;
      }
      if (!this.more) {
        const art = [
          'flower-rose',
          'bee-queenie-0',
          'bee-stinger-0',
          'storage',
          'bee-buzzby-0',
          'brood-cell',
        ];
        add(
          this.add.image(width / 2, height * 0.58, art[(this.page - 2) % art.length]!).setScale(5),
        );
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
          color: PALETTE.text,
        }),
      );
      announce(`${CLOSING_LINE} Produced by Minus 80 Studios.`);
      return;
    }
    this.scene.start('Title');
  }
}
