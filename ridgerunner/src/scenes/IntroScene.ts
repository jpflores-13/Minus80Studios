import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { progress, saveProgress } from '../config/progress';
import { drawBackdrop } from '../render/backdrop';
import { announce } from '../ui/announce';
import { light } from '../ui/fx';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

const LINES = [
  'A little salamander follows the water.',
  'The streams feel familiar.',
  'Beyond the ridge, others are waiting.',
];

export class IntroScene extends Phaser.Scene {
  private moss!: Phaser.GameObjects.Image;

  constructor() {
    super('Intro');
  }

  create(data: { replay?: boolean }): void {
    if (progress().seenIntro && !data.replay) return void this.scene.start('Title');
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.forest).fadeIn(400);
    drawBackdrop(this);
    light(this, width * 0.4, height * 0.7, PALETTE.gold, 300, 0.45).setDepth(-1);
    this.moss = this.add
      .image(width * 0.4, height * 0.7, 'moss-0')
      .setScale(6)
      .setDepth(0);
    if (!progress().reducedEffects)
      this.tweens.add({
        targets: this.moss,
        x: '+=40',
        duration: 2600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    const texts = LINES.map((l, i) =>
      addCenteredText(this, 160 + i * 70, l, {
        ...TEXT_STYLES.title,
        fontSize: '34px',
        wordWrap: { width: 900 },
      })
        .setStroke('#14201a', 8)
        .setAlpha(0),
    );
    LINES.forEach((l, i) =>
      this.time.delayedCall(700 + i * 1600, () => {
        texts[i]?.setAlpha(1);
        announce(l);
      }),
    );
    const done = () => {
      saveProgress({ seenIntro: true });
      this.scene.start('Title');
    };
    this.time.delayedCall(700 + LINES.length * 1600 + 900, done);
    this.input.once('pointerup', done);
    this.input.keyboard?.once('keydown', done);
    addCenteredText(this, height - 50, 'SKIP ▸▸', TEXT_STYLES.title);
  }
}
