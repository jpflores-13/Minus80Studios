import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress, saveProgress } from '../config/progress';
import { DIFFICULTIES, type Difficulty } from '../config/tuning';
import { STAGES } from '../levels';
import { Button } from '../ui/Button';
import { cellStage } from '../render/cellStage';
import { requestTutorial } from '../ui/Coach';
import { bob, light } from '../ui/fx';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

const ORDER: Difficulty[] = ['casual', 'arcade', 'precision'];

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.night).fadeIn(400);
    cellStage(this);
    light(this, width * 0.18, height * 0.62, PALETTE.gold, 200, 0.4);
    light(this, width * 0.82, height * 0.6, PALETTE.magenta, 240, 0.5);
    const ace = this.add.image(width * 0.18, height * 0.62, 'ace-idle').setScale(14);
    const chop = this.add.image(width * 0.82, height * 0.58, 'chop-0').setScale(6);
    bob(this, ace, 18, 900);
    bob(this, chop, 10, 1400);
    this.add.image(width * 0.82, height * 0.81, 'gene').setScale(4);

    // Always visible, not buried in MORE: a one-click way back to the rest of the studio.
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    addCenteredText(this, 120, 'OFF TARGET.', TEXT_STYLES.display);
    addCenteredText(this, 196, 'Every second counts.', {
      ...TEXT_STYLES.hud,
      color: PALETTE.textMint,
    });

    const next = STAGES.find((s) => s.number === progress().cleared + 1) ?? STAGES[0]!;
    new Menu(
      this,
      [
        {
          label: () => (progress().cleared > 0 ? `CONTINUE: STAGE ${next.number}` : 'PLAY'),
          action: () =>
            progress().seenIntro ? this.startStage(next.id) : this.scene.start('Intro'),
        },
        {
          label: () => 'HOW TO PLAY',
          action: () => {
            requestTutorial('basics');
            this.startStage('stage-1');
          },
        },
        { label: () => 'STAGES & TIME TRIALS', action: () => this.scene.start('StageSelect') },
        {
          label: () => `DIFFICULTY: ${DIFFICULTIES[progress().difficulty].name.toUpperCase()}`,
          help: DIFFICULTIES[progress().difficulty].description,
          action: () => {
            const i = ORDER.indexOf(progress().difficulty);
            saveProgress({ difficulty: ORDER[(i + 1) % ORDER.length] ?? 'arcade' });
          },
        },
        { label: () => 'SETTINGS & ACCESSIBILITY', action: () => this.scene.start('Settings') },
        { label: () => 'DID YOU KNOW?', action: () => this.scene.start('Ending') },
        { label: () => 'MORE', action: () => this.scene.start('More') },
      ],
      width / 2,
      262,
      440,
      58,
    );
    sound.playSong('title');
  }

  private startStage(id: string): void {
    const stage = STAGES.find((s) => s.id === id);
    if (stage?.chooseHero) this.scene.start('HeroSelect', { stageId: id });
    else this.scene.start('Stage', { stageId: id });
  }
}
