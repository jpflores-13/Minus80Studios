import Phaser from 'phaser';
import { toggleFullscreen } from '../ui/fullscreen';
import { sound } from '../audio/Sound';
import { PALETTE, PIXEL } from '../config/gameConfig';
import { isUnlocked, progress } from '../config/progress';
import { LEVELS } from '../levels';
import { announce } from '../ui/announce';
import { paintLand } from '../render/land';
import { requestTutorial } from '../ui/Coach';
import { motes, vignette } from '../ui/fx';
import { Button } from '../ui/Button';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

interface Item {
  label: () => string;
  action: () => void;
}

export class TitleScene extends Phaser.Scene {
  private items: { item: Item; text: Phaser.GameObjects.Text }[] = [];
  private index = 0;

  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.grass);
    this.cameras.main.fadeIn(600);
    const art = LEVELS[2] ?? LEVELS[0]!;
    paintLand(this, 'title-land', width, height, art.segments, [], 12);
    this.add.image(0, 0, 'title-land').setOrigin(0);
    for (let i = 0; i < 26; i++) {
      const x = (i * 173) % (width - 120);
      const y = 120 + ((i * 271) % (height - 130));
      const tree = this.add
        .image(x, y, i % 5 === 0 ? 'house' : 'tree')
        .setOrigin(0.5, 1)
        .setScale(PIXEL * 1.5)
        .setDepth(y / 1000);
      if (i % 5 && !progress().reducedEffects)
        this.tweens.add({
          targets: tree,
          angle: { from: -2, to: 2 },
          duration: 1500 + i * 60,
          yoyo: true,
          repeat: -1,
        });
    }
    motes(this, { color: [0xffffff, 0xfff2a8], count: 34, speedX: [8, 26], alpha: 0.7, depth: 3 });
    vignette(this, 0x0c2a14, 0.7, 4);
    const bottle = this.add
      .image(-40, height * 0.36, 'gps')
      .setScale(PIXEL * 1.5)
      .setDepth(4);
    if (!progress().reducedEffects)
      this.tweens.add({ targets: bottle, x: width + 40, duration: 14000, repeat: -1 });

    // Always visible, not just a menu item further down: a one-click way back to the studio.
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    addCenteredText(this, height * 0.24, 'DOWNSTREAM!', {
      ...TEXT_STYLES.display,
      fontSize: '110px',
      stroke: '#1d4a3a',
      strokeThickness: 16,
    }).setDepth(5);
    addCenteredText(this, height * 0.37, 'Everything flows somewhere.', {
      ...TEXT_STYLES.bodyLight,
      fontSize: '28px',
      stroke: '#1d4a3a',
      strokeThickness: 7,
    }).setDepth(5);

    const ids = LEVELS.map((l) => l.id);
    const targets = LEVELS.map((l) => l.target);
    const nextLevel =
      LEVELS.find((_, i) => isUnlocked(ids, i, targets) && !progress().levels[ids[i]!]) ??
      LEVELS[0]!;
    const menu: Item[] = [
      {
        label: () => (progress().levels['level-1'] ? `CONTINUE: ${nextLevel.name}` : 'PLAY'),
        action: () =>
          progress().climateChosen || !progress().levels['level-1']
            ? this.scene.start('Level', { levelId: nextLevel.id })
            : this.scene.start('Climate', {
                next: { scene: 'Level', data: { levelId: nextLevel.id } },
              }),
      },
      {
        label: () => 'HOW TO PLAY',
        action: () => {
          requestTutorial('basics');
          this.scene.start('Level', { levelId: 'level-1' });
        },
      },
      { label: () => 'CHOOSE A LEVEL', action: () => this.scene.start('LevelSelect') },
      { label: () => 'DID YOU KNOW?', action: () => this.scene.start('Ending') },
      { label: () => 'SETTINGS & ACCESSIBILITY', action: () => this.scene.start('Settings') },
      ...(this.sys.game.device.fullscreen.available
        ? [
            {
              label: () => (this.scale.isFullscreen ? 'EXIT FULL SCREEN' : 'FULL SCREEN'),
              action: () => toggleFullscreen(this),
            },
          ]
        : []),
    ];
    this.items = menu.map((item, i) => {
      const text = addCenteredText(this, height * 0.49 + i * 62, '', {
        ...TEXT_STYLES.body,
        backgroundColor: '#2d2a26aa',
        fontSize: '27px',
        fontStyle: 'bold',
        padding: { x: 26, y: 11 },
      })
        .setColor(PALETTE.textLight)
        .setDepth(5)
        .setInteractive({ useHandCursor: true });
      text.on('pointerover', () => this.select(i));
      text.on('pointerup', () => this.activate());
      return { item, text };
    });
    this.select(0);

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.select(this.index - 1));
    kb?.on('keydown-DOWN', () => this.select(this.index + 1));
    kb?.on('keydown-ENTER', () => this.activate());
    kb?.on('keydown-SPACE', () => this.activate());
    kb?.on('keydown-M', () => {
      sound.toggleMute();
      this.refresh();
    });
    const vol = (d: number) => {
      sound.unlock();
      sound.setVolume(progress().volume + d);
      sound.play('click');
      this.refresh();
    };
    kb?.on('keydown-MINUS', () => vol(-0.1));
    kb?.on('keydown-PLUS', () => vol(0.1));
    kb?.on('keydown-EQUALS', () => vol(0.1));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb?.removeAllListeners());
  }

  private select(i: number): void {
    this.index = (i + this.items.length) % this.items.length;
    this.refresh();
    const item = this.items[this.index]?.item;
    if (item) announce(`${item.label()}, ${this.index + 1} of ${this.items.length}`);
  }

  private refresh(): void {
    this.items.forEach(({ item, text }, i) => {
      text.setText(i === this.index ? `▸ ${item.label()} ◂` : item.label());
      text.setAlpha(i === this.index ? 1 : 0.75);
    });
  }

  private activate(): void {
    sound.unlock();
    sound.play('click');
    this.items[this.index]?.item.action();
    this.refresh();
  }
}
