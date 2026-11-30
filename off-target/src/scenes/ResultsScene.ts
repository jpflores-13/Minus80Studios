import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress, recordClear } from '../config/progress';
import { STAGES } from '../levels';
import { DID_YOU_KNOW, randomQuickFact } from '../content/science';
import { scoreGame, type GameState } from '../systems/game';
import { announce } from '../ui/announce';
import { cellStage } from '../render/cellStage';
import { burst } from '../ui/fx';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

// After a stage: what happened, the score, and quick ways to go again.
export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: { stageId: string; hero: string; timeTrial: boolean; state: GameState }): void {
    const s = data.state;
    const stage = s.stage;
    const won = s.status === 'won';
    const { width } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.night);
    cellStage(this);
    if (won)
      burst(this, width / 2, 130, [PALETTE.mint, PALETTE.gold, 0xffffff], 70, {
        speed: 460,
        life: 1200,
      });
    addCenteredText(this, 60, won ? 'TARGET PROTECTED!' : 'CUT!', {
      ...TEXT_STYLES.title,
      color: won ? PALETTE.textMint : PALETTE.textRed,
    });
    const lines: string[] = [];
    let summary: string;
    if (won) {
      const sc = scoreGame(s);
      const rec = recordClear(stage.id, stage.number, s.difficulty, sc.total, sc.stars, s.time);
      addCenteredText(this, 130, '★'.repeat(sc.stars) + '☆'.repeat(3 - sc.stars), {
        ...TEXT_STYLES.display,
        fontSize: '64px',
      });
      lines.push(
        `${sc.total}${rec.newScore ? '  BEST!' : ''}`,
        `${s.time.toFixed(1)}s${rec.newTime ? '  RECORD!' : ''}`,
      );
      summary = `Target protected. ${sc.stars} stars. Score ${sc.total}. Time ${s.time.toFixed(1)} seconds.`;
    } else {
      lines.push(s.lostReason === 'desired-blocked' ? 'That was the good one!' : 'Too slow!');
      summary = lines[0] ?? '';
    }
    addCenteredText(this, 290, lines.join('\n'), {
      ...TEXT_STYLES.title,
      fontSize: '54px',
      align: 'center',
      lineSpacing: 14,
    });

    const fact = randomQuickFact(Math.floor(s.time * 1000) + stage.number);
    addCenteredText(this, 455, `${DID_YOU_KNOW} ${fact}`, {
      ...TEXT_STYLES.body,
      color: PALETTE.textDim,
      wordWrap: { width: width - 160 },
      align: 'center',
    });

    const next = STAGES.find((x) => x.number === stage.number + 1);
    const again = () =>
      this.scene.start('Stage', { stageId: stage.id, hero: data.hero, timeTrial: data.timeTrial });
    const items = [
      { label: () => 'PLAY AGAIN', action: again },
      ...(won && next
        ? [
            {
              label: () => `NEXT: ${next.name.toUpperCase()}`,
              action: () =>
                this.scene.start(next.chooseHero ? 'HeroSelect' : 'Stage', { stageId: next.id }),
            },
          ]
        : []),
      ...(won && !next
        ? [{ label: () => 'WHAT WAS THAT ALL ABOUT?', action: () => this.scene.start('Ending') }]
        : []),
      { label: () => 'STAGES', action: () => this.scene.start('StageSelect') },
    ];
    const menu = new Menu(this, items, width / 2, 550, 420, 60, () =>
      this.scene.start('StageSelect'),
    );
    if (won && items.length > 2) menu.focus(1, false);
    this.input.keyboard?.on('keydown-R', again);
    sound.playSong('title');
    announce(`${summary} Press R to play again.`);
    void progress;
  }
}
