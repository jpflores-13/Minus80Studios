import Phaser from 'phaser';
import type { CharacterConfig } from '../characters/types';
import { TUNING } from '../config/tuning';
import type { HuntState } from '../systems/hunt';
import type { AbilitySlot } from '../systems/venom';
import { settings } from '../config/settings';
import { announce } from './announce';
import { TEXT_STYLES } from './text';

const label = (name: string) => ({ SPACE: 'SPACE', ESC: 'ESC' })[name] ?? name;
const SLOTS: { slot: AbilitySlot; key: () => string }[] = [
  { slot: 'primary', key: () => label(settings().keys.primary) },
  { slot: 'secondary', key: () => label(settings().keys.secondary) },
  { slot: 'capture', key: () => label(settings().keys.capture) },
];

// Hunt HUD: objective, timer, venom, ability status and the first-hunt checklist.
export class Hud {
  private readonly objective: Phaser.GameObjects.Text;
  private readonly timer: Phaser.GameObjects.Text;
  private readonly venomBar: Phaser.GameObjects.Rectangle;
  private readonly venomLabel: Phaser.GameObjects.Text;
  private readonly abilityTexts: Phaser.GameObjects.Text[] = [];
  private readonly toast: Phaser.GameObjects.Text;
  private toastUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly character: CharacterConfig,
  ) {
    const { width, height } = scene.scale;
    const depth = 100;
    this.objective = scene.add
      .text(24, 12, '', { ...TEXT_STYLES.hud, fontSize: '44px' })
      .setDepth(depth);
    this.timer = scene.add
      .text(width / 2, 14, '', { ...TEXT_STYLES.hud, fontSize: '32px' })
      .setOrigin(0.5, 0)
      .setDepth(depth);

    // Large text needs more room at the bottom.
    const lift = settings().largeText ? 26 : 0;
    const barY = height - 112 - lift;
    scene.add
      .rectangle(width / 2 - 200, barY, 400, 14, 0x000000, 0.45)
      .setOrigin(0, 0.5)
      .setDepth(depth);
    this.venomBar = scene.add
      .rectangle(width / 2 - 200, barY, 400, 14, character.palette.accent, 0.9)
      .setOrigin(0, 0.5)
      .setDepth(depth);
    this.venomLabel = scene.add
      .text(width / 2 - 200, barY - 28, '', TEXT_STYLES.small)
      .setDepth(depth);

    SLOTS.forEach((_, i) => {
      this.abilityTexts.push(
        scene.add
          .text(width / 2 + (i - 1) * 230, height - 84 - lift, '', {
            ...TEXT_STYLES.small,
            fontStyle: 'bold',
            align: 'center',
          })
          .setDepth(depth)
          .setBackgroundColor('#06192bcc')
          .setPadding(10, 6, 10, 6)
          .setOrigin(0.5, 0)
          .setFixedSize(222, 0),
      );
    });
    this.toast = scene.add
      .text(width / 2, height - 170, '', {
        ...TEXT_STYLES.body,
        fontSize: '34px',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(depth);
  }

  update(state: HuntState, touch: boolean): void {
    const target = TUNING.hunt.objectiveCaptures;
    const pips =
      '●'.repeat(Math.min(state.captured, target)) +
      '○'.repeat(Math.max(0, target - state.captured));
    this.objective.setText(`${pips.split('').join(' ')}`);
    if (state.options.relaxed) {
      this.timer.setText('∞');
    } else {
      const left = Math.max(0, TUNING.hunt.timeLimitSeconds - state.time);
      this.timer.setText(
        `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`,
      );
    }

    const v = state.venom;
    const resource = this.character.resourceName;
    this.venomBar.width = 400 * (v.reserve / v.max);
    this.venomLabel.setText(resource.toUpperCase());

    SLOTS.forEach(({ slot, key }, i) => {
      const a = this.character.abilities[slot];
      const cd = v.cooldowns[slot];
      const needsTarget =
        ((a.kind === 'lock' || a.kind === 'reel') && !state.tether) ||
        (a.kind === 'burst' && !state.pursuit);
      const reeling = a.kind === 'reel' && state.tether?.reeling;
      const activeFor =
        a.kind === 'camouflage' && state.camouflage > 0
          ? state.camouflage
          : a.kind === 'pursuit' && state.pursuit
            ? Math.max(0, state.pursuit.until - state.time)
            : null;
      const status =
        activeFor !== null
          ? `${a.kind === 'pursuit' ? 'CHASING' : 'ACTIVE'} ${activeFor.toFixed(1)}s`
          : cd > 0
            ? `${cd.toFixed(1)}s`
            : v.reserve < a.cost
              ? `LOW ${resource.toUpperCase()}`
              : needsTarget
                ? a.kind === 'burst'
                  ? 'NEEDS A CHASE'
                  : 'NEEDS A STRIKE'
                : reeling
                  ? 'REELING…'
                  : 'READY';
      const t = this.abilityTexts[i];
      t?.setText(`${key()}  ${a.label}${status === 'READY' ? '' : `\n${status}`}`);
      t?.setVisible(!touch);
      t?.setAlpha(status === 'READY' ? 1 : 0.55);
    });

    if (this.scene.time.now > this.toastUntil) this.toast.setText('');
  }

  say(message: string, ms = 1800): void {
    announce(message);
    this.toast.setText(message);
    this.toastUntil = this.scene.time.now + ms;
  }
}
