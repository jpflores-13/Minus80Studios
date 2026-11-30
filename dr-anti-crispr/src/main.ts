import Phaser from 'phaser';
import './style.css';
import { createGameConfig } from './config/gameConfig';
import { textScale } from './config/progress';
import { BattleScene } from './scenes/BattleScene';
import { BestiaryScene } from './scenes/BestiaryScene';
import { BootScene } from './scenes/BootScene';
import { EndingScene } from './scenes/EndingScene';
import { IntroScene } from './scenes/IntroScene';
import { MoreScene } from './scenes/MoreScene';
import { PauseScene } from './scenes/PauseScene';
import { ResultsScene } from './scenes/ResultsScene';
import { SettingsScene } from './scenes/SettingsScene';
import { SplashScene } from './scenes/SplashScene';
import { TitleScene } from './scenes/TitleScene';
import { CoachScene, trackInput } from './ui/Coach';
import { watchPerformance } from './ui/fx';
import { installKeyFix } from './ui/keys';
import { installTextScaling } from './ui/textScaling';

installTextScaling(textScale);
installKeyFix();
trackInput();

const game = new Phaser.Game(
  createGameConfig('game-container', [
    BootScene,
    SplashScene,
    IntroScene,
    TitleScene,
    SettingsScene,
    BestiaryScene,
    MoreScene,
    BattleScene,
    PauseScene,
    ResultsScene,
    EndingScene,
    CoachScene,
  ]),
);

watchPerformance(game);
if (import.meta.env.DEV) (window as unknown as { __game?: Phaser.Game }).__game = game;

game.events.once(Phaser.Core.Events.READY, () => {
  game.canvas.setAttribute('role', 'application');
  game.canvas.setAttribute(
    'aria-label',
    'Dr. Anti-CRISPR game. Drag or use the arrow keys to move; you fire automatically. E uses the cloud, Space calls reinforcements, Escape pauses. Game messages are read aloud.',
  );
  game.canvas.setAttribute('tabindex', '0');
});
