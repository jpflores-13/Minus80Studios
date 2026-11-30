import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress, saveProgress } from '../config/progress';
import { DID_YOU_KNOW, randomQuickFact } from '../content/science';
import { finalScore, type Mode, type World } from '../systems/world';
import { announce } from '../ui/announce';
import { hostInterior } from '../render/host';
import { burst } from '../ui/fx';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

// The post-game summary, with a one-tap replay.
export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: { mode: Mode; world: World }): void {
    const w = data.world;
    const won = w.phase === 'won';
    const sc = finalScore(w);
    const { width } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.night);
    hostInterior(this);
    if (won)
      burst(this, width / 2, 190, [PALETTE.mint, PALETTE.gold, 0xffffff], 80, {
        speed: 480,
        life: 1200,
      });
    const p = progress();
    let best = false;
    if (data.mode === 'campaign' && sc.total > p.bestCampaign) {
      saveProgress({ bestCampaign: sc.total });
      best = true;
    }
    if (data.mode === 'endless' && sc.total > p.bestEndless) {
      saveProgress({ bestEndless: sc.total });
      best = true;
    }
    if (data.mode === 'daily' && sc.total > (p.daily[String(w.seed)] ?? 0)) {
      saveProgress({ daily: { ...p.daily, [String(w.seed)]: sc.total } });
      best = true;
    }
    if (won && data.mode === 'campaign') saveProgress({ campaignWon: true });

    addCenteredText(this, 120, won ? 'HOST TAKEN OVER!' : 'GENOME LOST', {
      ...TEXT_STYLES.title,
      color: won ? PALETTE.textMint : PALETTE.textRed,
    });
    addCenteredText(this, 190, `${sc.total}${best ? '  NEW BEST!' : ''}`, {
      ...TEXT_STYLES.display,
      fontSize: '64px',
    });
    addCenteredText(this, 330, `${w.stats.inhibited} stopped\n${w.stats.wavesCleared} waves`, {
      ...TEXT_STYLES.title,
      align: 'center',
      lineSpacing: 14,
    });
    const fact = randomQuickFact(Math.floor(w.time * 1000) + sc.total);
    addCenteredText(this, 600, `${DID_YOU_KNOW} ${fact}`, {
      ...TEXT_STYLES.body,
      color: PALETTE.textDim,
      wordWrap: { width: width - 100 },
      align: 'center',
    });
    const again = () => this.scene.start('Battle', { mode: data.mode });
    new Menu(
      this,
      [
        { label: () => 'PLAY AGAIN', action: again },
        ...(won && data.mode === 'campaign'
          ? [{ label: () => 'WHAT WAS THAT ALL ABOUT?', action: () => this.scene.start('Ending') }]
          : []),
        { label: () => 'TITLE', action: () => this.scene.start('Title') },
      ],
      width / 2,
      930,
      500,
      90,
      () => this.scene.start('Title'),
    );
    this.input.keyboard?.on('keydown-R', again);
    sound.playSong('title');
    announce(
      `${won ? 'You won.' : 'Your genome was destroyed.'} Score ${sc.total}. ${w.stats.inhibited} machines inhibited. Press R to play again.`,
    );
  }
}
