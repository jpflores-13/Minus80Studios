import Phaser from 'phaser';
import { getCharacter, preyNoun, preySpritePrefix } from '../characters';
import { PALETTE, PIXEL } from '../config/gameConfig';
import { settings } from '../config/settings';
import { TUNING } from '../config/tuning';
import { DID_YOU_KNOW, randomQuickFact } from '../content/science';
import { Reef } from '../entities/Reef';
import { burst } from '../ui/fx';
import { Button } from '../ui/Button';
import { announce } from '../ui/announce';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

export interface ResultsData {
  won: boolean;
  characterId: string;
  captured: number;
  seconds: number;
  venomSpent: number;
  capturedSchools?: number[];
}

/** Sequence A of the ending: HUNT COMPLETE, with real run stats and captured prey. */
export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    const c = getCharacter(data.characterId);
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.navy);
    new Reef(this, 2026);
    this.add.rectangle(0, 0, width, height, 0x031220, 0.62).setOrigin(0);
    if (data.won)
      burst(this, width / 2, height * 0.4, [c.palette.accent, 0xffffff, 0xffd36b], 60, {
        speed: 460,
        life: 1100,
      });
    this.cameras.main.fadeIn(500);

    addCenteredText(this, height * 0.16, data.won ? 'GOTCHA!' : 'THEY GOT AWAY', TEXT_STYLES.title);

    const spritePrefix = preySpritePrefix(c);
    this.add.image(width / 2, height * 0.4, `player-${c.id}`).setScale(PIXEL * 1.6);
    (data.capturedSchools ?? []).forEach((school, i, all) => {
      const x = width / 2 + (i - (all.length - 1) / 2) * 60;
      const prey = this.add
        .image(x, height * 0.51, `${spritePrefix}-${school % 3}`)
        .setScale(PIXEL)
        .setAlpha(0);
      this.tweens.add({ targets: prey, alpha: 1, duration: 300, delay: 400 + i * 200 });
    });

    const mins = Math.floor(data.seconds / 60);
    const secs = String(Math.floor(data.seconds % 60)).padStart(2, '0');
    addCenteredText(
      this,
      height * 0.62,
      `${'●'.repeat(Math.min(data.captured, TUNING.hunt.objectiveCaptures))}${'○'.repeat(Math.max(0, TUNING.hunt.objectiveCaptures - data.captured))}     ${mins}:${secs}`,
      { ...TEXT_STYLES.title, align: 'center' },
    );

    const seedBase = Math.floor(data.seconds * 1000) + data.captured;
    const fact = randomQuickFact(c.id, seedBase);
    addCenteredText(this, height * 0.72, `${DID_YOU_KNOW} ${fact}`, {
      ...TEXT_STYLES.body,
      wordWrap: { width: width - 200 },
      align: 'center',
      lineSpacing: 10,
    });

    new Button(this, 70, 44, 100, 60, '⌂', () => this.scene.start('Title'), c.palette.accent);
    const seen = settings().seenDiscovery.includes(c.id);
    announce(
      `${data.won ? 'Hunt complete. Nature does it better.' : 'The reef wins this time.'} ` +
        `${c.name}. ${data.captured} of ${TUNING.hunt.objectiveCaptures} ${preyNoun(c, data.captured)} captured in ${mins} minutes ${secs} seconds. ` +
        (data.won
          ? 'Press Enter for the science, R to hunt again, C to choose another assassin, T for the title.'
          : 'Press Enter to try again, C to choose another assassin, T for the title.'),
    );
    const toScience = () => this.scene.start('Discovery', { characterId: c.id, mode: 'ending' });
    const again = () => this.scene.start('Hunt', { characterId: c.id });
    const choose = () => this.scene.start('Select', { mode: 'hunt', characterId: c.id });
    const y = height * 0.86;
    if (data.won) {
      new Button(
        this,
        width / 2 - 270,
        y,
        250,
        56,
        seen ? 'THE SCIENCE' : 'CONTINUE',
        toScience,
        c.palette.accent,
      );
      new Button(this, width / 2, y, 250, 56, 'HUNT AGAIN', again, c.palette.accent);
      new Button(this, width / 2 + 270, y, 250, 56, 'CHOOSE ASSASSIN', choose, c.palette.accent);
    } else {
      new Button(this, width / 2 - 140, y, 250, 56, 'TRY AGAIN', again, c.palette.accent);
      new Button(this, width / 2 + 140, y, 250, 56, 'CHOOSE ASSASSIN', choose, c.palette.accent);
    }

    // Auto-continue into the science reveal on a first win (skippable there).
    if (data.won && !seen) this.time.delayedCall(4500, toScience);

    const kb = this.input.keyboard;
    kb?.once('keydown-ENTER', data.won ? toScience : again);
    kb?.once('keydown-R', again);
    kb?.once('keydown-C', choose);
    kb?.once('keydown-T', () => this.scene.start('Title'));
  }
}
