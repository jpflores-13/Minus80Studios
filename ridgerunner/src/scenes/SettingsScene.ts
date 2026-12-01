import Phaser from 'phaser';
import { music } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress, saveProgress } from '../config/progress';
import { drawBackdrop } from '../render/backdrop';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

export class SettingsScene extends Phaser.Scene {
  private menu!: Menu;

  constructor() {
    super('Settings');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.forest);
    drawBackdrop(this);
    const { width } = this.scale;
    addCenteredText(this, 70, 'SETTINGS & ACCESSIBILITY', TEXT_STYLES.title);
    this.menu = new Menu(
      this,
      [
        {
          label: () => `MUSIC: ${progress().music ? 'ON' : 'OFF'}`,
          action: () => music.toggle(),
        },
        {
          label: () => `VOLUME: ${Math.round(progress().volume * 100)}%`,
          action: () => music.nextVolume(),
        },
        {
          label: () => `REDUCED MOTION: ${progress().reducedEffects ? 'ON' : 'OFF'}`,
          help: 'Turns off screen-shake-style effects and background animation.',
          action: () => {
            saveProgress({ reducedEffects: !progress().reducedEffects });
            this.menu.refresh();
          },
        },
        {
          label: () => `LARGE TEXT: ${progress().largeText ? 'ON' : 'OFF'}`,
          action: () => {
            saveProgress({ largeText: !progress().largeText });
            this.menu.refresh();
          },
        },
        {
          label: () => `EASIER MOISTURE: ${progress().easyMode ? 'ON' : 'OFF'}`,
          help: 'Terrain drains moisture more slowly. A kinder difficulty, not a different game.',
          action: () => {
            saveProgress({ easyMode: !progress().easyMode });
            this.menu.refresh();
          },
        },
        {
          label: () => 'CONTROLS',
          help: 'Walk: WASD, arrows or drag. Raise tail: Space, E or TAIL. Pause: Esc or P. Restart: R. Gamepad: stick, A.',
          action: () => undefined,
        },
        { label: () => 'BACK', action: () => this.scene.start('Title') },
      ],
      width / 2,
      140,
      560,
      72,
      () => this.scene.start('Title'),
    );
  }
}
