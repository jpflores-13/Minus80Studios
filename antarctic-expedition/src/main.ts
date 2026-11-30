import Phaser from 'phaser';
import './style.css';
import { createGameConfig } from './config/gameConfig';
import { textScale } from './config/progress';
import { BootScene } from './scenes/BootScene';
import { CampaignEndingScene } from './scenes/CampaignEndingScene';
import { DiveResultsScene } from './scenes/DiveResultsScene';
import { DiveScene } from './scenes/DiveScene';
import { EndlessResultsScene } from './scenes/EndlessResultsScene';
import { EndlessScene } from './scenes/EndlessScene';
import { ExpeditionIntroScene } from './scenes/ExpeditionIntroScene';
import { JournalScene } from './scenes/JournalScene';
import { MoreScene } from './scenes/MoreScene';
import { MysteryScene } from './scenes/MysteryScene';
import { OneDropResultsScene } from './scenes/OneDropResultsScene';
import { OneDropScene } from './scenes/OneDropScene';
import { PauseScene } from './scenes/PauseScene';
import { ReconstructRevealScene } from './scenes/ReconstructRevealScene';
import { ReconstructScene } from './scenes/ReconstructScene';
import { ScaleSelectScene } from './scenes/ScaleSelectScene';
import { SettingsScene } from './scenes/SettingsScene';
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
    TitleScene,
    ScaleSelectScene,
    OneDropScene,
    OneDropResultsScene,
    DiveScene,
    DiveResultsScene,
    ReconstructScene,
    ReconstructRevealScene,
    JournalScene,
    MysteryScene,
    MoreScene,
    SettingsScene,
    ExpeditionIntroScene,
    CampaignEndingScene,
    EndlessScene,
    EndlessResultsScene,
    PauseScene,
    CoachScene,
  ]),
);

watchPerformance(game);
if (import.meta.env.DEV) (window as unknown as { __game?: Phaser.Game }).__game = game;

game.events.once(Phaser.Core.Events.READY, () => {
  game.canvas.setAttribute('role', 'application');
  game.canvas.setAttribute(
    'aria-label',
    'Antarctic Expedition. Tap a particle to document the target, tap its question mark badge to document it as uncertain instead. Escape to pause. Game messages are read aloud.',
  );
  game.canvas.setAttribute('tabindex', '0');
});
