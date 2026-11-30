import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { ACHIEVEMENT_ORDER } from '../content/achievements';
import { PALETTE } from '../config/gameConfig';
import { progress } from '../config/progress';
import { LEVELS } from '../levels';
import { Button } from '../ui/Button';
import { burrow } from '../render/burrow';
import { requestTutorial } from '../ui/Coach';
import { HIRES } from '../ui/hires';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';
import { clearedCount } from './LevelSelectScene';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.charcoal).fadeIn(300);
    burrow(this);
    const mole = this.add
      .image(width * 0.2, height * 0.62, 'mole-0')
      .setScale(9 / HIRES)
      .setRotation(-0.3);
    if (!progress().reducedEffects)
      this.tweens.add({
        targets: mole,
        angle: -10,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    // Always visible, not buried in MORE: a one-click way back to the rest of the studio.
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    addCenteredText(this, 140, 'STARSTRUCK.', { ...TEXT_STYLES.display, fontSize: '96px' });
    addCenteredText(this, 220, 'It’s not what you see. It’s what you feel.', {
      ...TEXT_STYLES.hud,
      color: PALETTE.textRose,
    });
    const cleared = clearedCount();
    const next = LEVELS[Math.min(cleared, LEVELS.length - 1)] ?? LEVELS[0]!;
    new Menu(
      this,
      [
        {
          label: () => (cleared > 0 ? `CONTINUE: ${next.name.toUpperCase()}` : 'PLAY'),
          action: () =>
            progress().seenIntro
              ? this.scene.start('Level', { levelId: next.id })
              : this.scene.start('Intro'),
        },
        {
          label: () => 'HOW TO PLAY',
          action: () => {
            requestTutorial('basics');
            this.scene.start('Level', { levelId: 'level-1' });
          },
        },
        { label: () => 'LEVELS', action: () => this.scene.start('LevelSelect') },
        {
          label: () => {
            const best = progress().bestWormageddon;
            return `WORMAGEDDON${best.score ? `  (best ${best.score}, ${best.seconds}s)` : ''}`;
          },
          action: () => this.scene.start('Level', { wormageddon: true }),
        },
        {
          label: () =>
            `ACHIEVEMENTS (${progress().achievements.length}/${ACHIEVEMENT_ORDER.length})`,
          action: () => this.scene.start('Achievements'),
        },
        { label: () => 'SETTINGS & ACCESSIBILITY', action: () => this.scene.start('Settings') },
        { label: () => 'DID YOU KNOW?', action: () => this.scene.start('Ending') },
        { label: () => 'MORE', action: () => this.scene.start('More') },
      ],
      width / 2 + 120,
      284,
      520,
      52,
    );
    addCenteredText(this, height - 30, 'A Minus 80 Studios game', TEXT_STYLES.hint);
    sound.playSong('title');
  }
}
