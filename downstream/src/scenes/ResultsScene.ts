import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress, recordResult } from '../config/progress';
import { DID_YOU_KNOW, randomQuickFact } from '../content/science';
import { getLevel, LEVELS } from '../levels';
import { performance, stars, type Tally } from '../systems/score';
import { burst, gradient, motes } from '../ui/fx';
import { Button } from '../ui/Button';
import { announce } from '../ui/announce';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

export interface ResultsData {
  levelId: string;
  tally: Tally;
  used: number;
  total: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

// Level results, straight from the simulation's bookkeeping.
export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    const level = getLevel(data.levelId, progress().climate);
    const t = data.tally;
    const perf = performance(t);
    const earned = stars(perf, level.stars);
    const passed = perf >= level.target;
    recordResult(level.id, perf, earned, t);
    const index = LEVELS.findIndex((l) => l.id === level.id);
    const next = LEVELS[index + 1];
    const isLast = index === LEVELS.length - 1;

    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.cream);
    gradient(
      this,
      'dawn',
      passed
        ? [
            [0, 0xbfeaf2],
            [0.6, 0xf4ead2],
            [1, 0xcfe6b0],
          ]
        : [
            [0, 0x8fa5ad],
            [0.6, 0xe2d3ae],
            [1, 0x9aa08a],
          ],
    );
    if (passed) {
      motes(this, {
        color: [0xffd98a, 0x8ff0c8, 0xffffff],
        count: 60,
        speedY: [-30, -6],
        alpha: 0.9,
        add: false,
      });
      burst(this, width / 2, 190, [0xffe27a, 0xffffff], 70, { speed: 420, life: 1200 });
    }
    this.cameras.main.fadeIn(400);
    sound.play(passed ? 'win' : 'lose');

    addCenteredText(this, 60, passed ? 'CLEAN WATER!' : 'TOO MUCH GOT AWAY', TEXT_STYLES.title);

    for (let i = 0; i < 3; i++) {
      const star = this.add
        .star(width / 2 + (i - 1) * 80, 190, 5, 16, 36, i < earned ? 0xf2b632 : PALETTE.creamDark)
        .setStrokeStyle(3, PALETTE.ink)
        .setScale(0);
      this.tweens.add({
        targets: star,
        scale: 1,
        duration: 300,
        delay: 300 + i * 250,
        ease: 'Back.easeOut',
        onStart: () => i < earned && sound.play('star'),
      });
    }
    addCenteredText(this, 330, `${pct(perf)}`, {
      ...TEXT_STYLES.body,
      fontSize: '84px',
      fontStyle: 'bold',
    });

    const rows: [string, string | number][] = [
      ['Potential litter', t.potential],
      ['Prevented at the source', t.prevented],
      ['Caught by traps and filters', t.intercepted],
      ['Hauled away by cleanup crews', t.removed],
      ['Reached the ocean', t.escaped],
      ['Still out in the environment', t.mobile + t.retained],
      ['Equipment used', `${data.used} / ${data.total}`],
    ];
    addCenteredText(this, 410, `kept out of the sea · goal ${pct(level.target)}`, TEXT_STYLES.body);
    announce(
      `${passed ? 'Watershed protected.' : 'Too much reached the ocean.'} Level ${level.number}, ${level.name}. ` +
        `${earned} of 3 stars. Kept ${pct(perf)} of the litter out of the ocean; the goal was ${pct(level.target)}. ` +
        rows.map(([label, value]) => `${label}: ${value}`).join('. ') +
        `. Press ${passed ? 'Enter for the ' + (isLast ? 'ending' : 'next level') + ', ' : 'Enter or '}R to replay, L for levels, H for home.`,
    );

    const fact = randomQuickFact(Math.floor(perf * 1000) + t.escaped);
    addCenteredText(this, 510, `${DID_YOU_KNOW} ${fact}`, {
      ...TEXT_STYLES.body,
      color: PALETTE.textDim,
      wordWrap: { width: width - 260 },
      align: 'center',
    });

    new Button(this, 70, 44, 100, 60, '⌂', () => this.scene.start('Title'), PALETTE.ink);
    this.input.keyboard?.once('keydown-H', () => this.scene.start('Title'));
    const replay = () => this.scene.start('Level', { levelId: level.id });
    const goNext = () =>
      isLast
        ? this.scene.start('Ending', {})
        : next && this.scene.start('Level', { levelId: next.id });
    const y = height - 60;
    new Button(this, width / 2 - 300, y, 240, 56, 'REPLAY', replay, PALETTE.ink);
    new Button(
      this,
      width / 2,
      y,
      240,
      56,
      'LEVELS',
      () => this.scene.start('LevelSelect'),
      PALETTE.ink,
    );
    if (passed)
      new Button(
        this,
        width / 2 + 300,
        y,
        240,
        56,
        isLast ? 'THE ENDING' : 'NEXT LEVEL',
        goNext,
        PALETTE.warn,
      );

    const kb = this.input.keyboard;
    kb?.once('keydown-R', replay);
    kb?.once('keydown-L', () => this.scene.start('LevelSelect'));
    kb?.once('keydown-ENTER', passed ? goNext : replay);
  }
}
