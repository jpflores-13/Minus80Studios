import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress } from '../config/progress';
import { CAMPAIGN } from '../content/campaign';
import { animalTexture, underIce } from '../render/ocean';
import { requestTutorial } from '../ui/Coach';
import { Button } from '../ui/Button';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.midnight).fadeIn(300);
    underIce(this, 1);
    const seal = this.add.image(-160, 520, animalTexture(this, 'leopardSeal')).setScale(1.5);
    const penguin = this.add
      .image(width + 120, 610, animalTexture(this, 'adeliePenguin'))
      .setFlipX(true);
    if (!progress().reducedEffects) {
      this.tweens.add({ targets: seal, x: width + 260, duration: 26000, repeat: -1 });
      this.tweens.add({
        targets: seal,
        y: 470,
        duration: 3200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({ targets: penguin, x: -200, duration: 14000, repeat: -1, delay: 4000 });
    } else {
      seal.setX(220);
      penguin.setX(1090);
    }
    // Always visible, not buried in MORE: a one-click way back to the rest of the studio.
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    addCenteredText(this, 150, 'ANTARCTIC EXPEDITION', {
      ...TEXT_STYLES.display,
      fontSize: '70px',
      stroke: '#04141f',
      strokeThickness: 12,
      color: PALETTE.textGold,
    });
    addCenteredText(this, 206, 'A research vessel in the Southern Ocean.', {
      ...TEXT_STYLES.hud,
      color: PALETTE.text,
      stroke: '#04141f',
      strokeThickness: 6,
    });
    const cleared = progress().campaignCleared;
    const campaignLabel = () =>
      cleared === 0
        ? 'BEGIN THE EXPEDITION'
        : cleared >= CAMPAIGN.length
          ? 'REPLAY THE EXPEDITION'
          : `CONTINUE — EXPEDITION ${cleared + 1} OF ${CAMPAIGN.length}`;
    new Menu(
      this,
      [
        {
          label: campaignLabel,
          action: () =>
            this.scene.start('ExpeditionIntro', {
              index: cleared >= CAMPAIGN.length ? 0 : cleared,
            }),
        },
        {
          label: () => 'DIVE (ARCADE)',
          action: () => this.scene.start('Dive', { nextScale: 'drop' }),
        },
        { label: () => 'ONE DROP (ARCADE)', action: () => this.scene.start('ScaleSelect') },
        {
          label: () => 'HOW TO PLAY',
          action: () => {
            requestTutorial('dive');
            this.scene.start('Dive', { nextScale: 'drop' });
          },
        },
        { label: () => 'MORE', action: () => this.scene.start('More') },
      ],
      width / 2,
      264,
      560,
      62,
    );
    addCenteredText(this, height - 22, 'A Minus 80 Studios game', TEXT_STYLES.hint);
    sound.playSong('title');
  }
}
