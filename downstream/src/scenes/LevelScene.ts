import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE, PIXEL, TOOLBAR_HEIGHT } from '../config/gameConfig';
import { progress } from '../config/progress';
import { TUNING } from '../config/tuning';
import { MapView } from '../entities/MapView';
import { getLevel } from '../levels';
import { CLIMATES, monthAt } from '../levels/climates';
import {
  EQUIPMENT_ORDER,
  type EquipmentKind,
  type LevelConfig,
  type PollutionSource,
  type Slot,
} from '../levels/types';
import {
  isSlotKind,
  move,
  place,
  remaining,
  remove,
  rotateBoom,
  type ActionsUsed,
  type Deployment,
  type Orientations,
  type Phase,
  type PlaceResult,
} from '../systems/equipment';
import { scout } from '../systems/gps';
import { pointAt, segmentLength, type Segment } from '../systems/network';
import { performance, tally } from '../systems/score';
import { advance, cleanup, createSim, syncEquipment, type SimState } from '../systems/sim';
import { forecast, INTENSITY_LABEL } from '../systems/weather';
import { Button } from '../ui/Button';
import { announce } from '../ui/announce';
import { drawMonthIcon } from '../ui/calendar';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, vignette } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';

const NAMES: Record<EquipmentKind, string> = {
  gps: 'GPS bottle',
  reusables: 'Reusables program',
  bin: 'Trash bin',
  filter: 'Storm drain filter',
  trap: 'Trash trap',
  boom: 'Floating boom',
  cleanup: 'Cleanup crew',
};

const HELP: Record<EquipmentKind, string> = {
  gps: 'tap a place to track its litter',
  reusables: 'tap a place to cut its litter',
  bin: 'put it by a place',
  filter: 'put it on a drain',
  trap: 'put it across the water',
  boom: 'steers litter. Tap to flip',
  cleanup: 'tap a full trap',
};

const REJECT: Record<Exclude<PlaceResult, { ok: true }>['reason'], string> = {
  'wrong-phase': 'Too late!',
  'no-slot': 'Use a glowing spot',
  'wrong-kind': 'Doesn’t fit there',
  occupied: 'Taken',
  'none-left': 'None left',
};

interface Drag {
  kind: EquipmentKind;
  from: string | null;
  ghost: Phaser.GameObjects.Image;
  startX: number;
  startY: number;
}

// One watershed: INVESTIGATE -> DEPLOY -> FLOW -> results.
// Rules live in src/systems; this scene handles input and drawing.
export class LevelScene extends Phaser.Scene {
  private level!: LevelConfig;
  private dep: Deployment = {};
  private orient: Orientations = {};
  private used: ActionsUsed = {};
  private phase: Phase = 'investigate';
  private sim: SimState | undefined;
  private map!: MapView;
  private selected: EquipmentKind | null = null;
  private drag: Drag | null = null;
  private paused = false;
  private fast = false;
  private ended = false;
  private briefing: Phaser.GameObjects.Container | null = null;
  private hintLabel!: Phaser.GameObjects.Text;
  private focusFx!: Phaser.GameObjects.Graphics;
  private focusIndex = -1;
  private inspected = new Set<string>();
  private reusableSources = new Set<string>();
  private hintFx!: Phaser.GameObjects.Graphics;

  private header!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private weatherText!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;
  private toast!: Phaser.GameObjects.Text;
  private toastUntil = 0;
  private inspect!: Phaser.GameObjects.Text;
  private pausedText!: Phaser.GameObjects.Text;
  private cards = new Map<
    EquipmentKind,
    {
      bg: Phaser.GameObjects.Rectangle;
      text: Phaser.GameObjects.Text;
      badge: Phaser.GameObjects.Text;
      key: string;
    }
  >();
  private mainButton!: Button;
  private pauseButton!: Button;
  private speedButton!: Button;

  constructor() {
    super('Level');
  }

  create(data: { levelId?: string }): void {
    this.level = getLevel(data.levelId ?? 'level-1', progress().climate);
    this.dep = {};
    this.orient = {};
    this.used = {};
    this.phase = 'investigate';
    this.sim = undefined;
    this.selected = null;
    this.drag = null;
    this.paused = false;
    this.fast = false;
    this.ended = false;
    this.cards.clear();
    this.inspected = new Set();
    this.reusableSources = new Set();

    this.map = new MapView(this, this.level);
    vignette(this, 0x0c1f14, 0.45, 32);
    this.buildTopBar();
    this.buildCalendar();
    this.buildScoutPanel();
    this.focusFx = this.add.graphics().setDepth(47);
    this.focusIndex = -1;
    this.buildToolbar();
    this.bindInput();
    this.enterPhase('investigate');
    if (this.level.number === 1 && shouldPlayTutorial('basics')) this.tutorial();
    else this.showBriefing();
    this.cameras.main.fadeIn(400);
    sound.unlock();
    sound.startAmbience();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sound.stopAmbience());

    if (import.meta.env.DEV) {
      void import('../debug/DebugPanel').then(({ DebugPanel }) =>
        DebugPanel.attach(this, () => ({ sim: this.sim, map: this.map, level: this.level })),
      );
    }
  }

  override update(time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.1);
    if (this.sim && this.phase === 'flow' && !this.paused) {
      const speed = (this.fast ? TUNING.sim.fastForward : 1) * (progress().relaxed ? 0.5 : 1);
      for (const e of advance(this.sim, dt * speed)) {
        if (e.type === 'intercepted') sound.play('catch');
        if (e.type === 'full') {
          sound.play('full');
          this.say('Full! Send a crew');
        }
        if (e.type === 'weather') {
          sound.setRain({ dry: 0, light: 1, moderate: 2, heavy: 3 }[e.conditions]);
          if (progress().relaxed && e.conditions !== 'dry' && !this.paused) {
            this.togglePause();
            this.say(`${INTENSITY_LABEL[e.conditions]}! Paused`, 6000);
            continue;
          }
          this.say(
            e.conditions === 'dry' ? 'Dry again' : `${INTENSITY_LABEL[e.conditions]}!`,
            4000,
          );
        }
        if (e.type === 'done') this.finish();
      }
    }
    this.map.boomHints = this.phase === 'deploy';
    const highlight = this.drag?.kind ?? this.selected;
    const editing = this.phase === 'deploy' || this.phase === 'flow';
    this.map.update(
      time,
      dt,
      this.dep,
      this.orient,
      editing ? highlight : null,
      this.sim,
      this.sim?.conditions ?? 'dry',
    );
    this.drawScoutHints(time);
    this.drawFocus(time);
    this.updateHud();
  }

  /** Level 1's tutorial: scout, plan, place, go. Nothing moves until the player presses GO. */
  private tutorial(): void {
    const button = () => ({ x: this.mainButton.bg.x, y: this.mainButton.bg.y, r: 70 });
    const placed = (kind: EquipmentKind) => Object.values(this.dep).includes(kind as never);
    const place = (kind: 'bin' | 'trap') => ({
      text: {
        touch: `Drag a ${kind} to a glowing spot`,
        keys: `Drag a ${kind} to a glowing spot`,
      },
      enter: () => {
        this.selected = kind;
        this.refreshToolbar();
      },
      target: () => {
        const card = this.cards.get(kind)?.bg;
        if (this.drag || (this.time.now % 4000 < 2000 && this.selected === kind)) {
          const slot = this.level.slots.find((s) => s.kind === kind && !this.dep[s.id]);
          if (slot) return { x: slot.pos.x, y: slot.pos.y, r: 34 };
        }
        return card ? { x: card.x + card.width / 2, y: card.y, r: 56 } : null;
      },
      done: () => placed(kind),
    });
    startCoach(this, {
      id: 'basics',
      edge: 'top',
      offset: 190,
      skipAt: { x: this.scale.width - 110, y: 112 },
      steps: [
        {
          text: 'Tap a place. Where does its litter go?',
          target: () => {
            const s = this.level.sources[0]!;
            return { x: s.pos.x, y: s.pos.y, r: 60 };
          },
          done: () => this.inspected.size > 0,
        },
        { text: 'Now make a plan', target: button, done: () => this.phase !== 'investigate' },
        place('bin'),
        place('trap'),
        { text: 'Let it rain!', target: button, done: () => this.phase === 'flow' },
      ],
      onEnd: () => undefined,
    });
  }

  // Phases

  private enterPhase(phase: Phase): void {
    this.phase = phase;
    this.focusIndex = -1;
    this.selected = null;
    if (phase === 'investigate') {
      this.mainButton.setText('PLAN ▸');
      if ((this.level.inventory.gps ?? 0) > 0) this.selected = 'gps';
    } else if (phase === 'deploy') {
      this.mainButton.setText('GO! ▸');
      if (!this.scene.isActive('Coach')) this.say('Drag tools onto the spots', 3000);
    } else if (phase === 'flow') {
      this.mainButton.setVisible(false);
      this.sim = createSim(this.level, this.dep, {
        orientations: this.orient,
        reusables: this.reusableSources,
      });
      this.sim.used = this.used;
      this.say('Here it comes!', 1800);
    }
    this.pauseButton.setVisible(phase === 'flow');
    this.speedButton.setVisible(phase === 'flow');
    this.refreshToolbar();
  }

  private onMainButton(): void {
    if (this.briefing) return this.closeBriefing();
    sound.play('click');
    if (this.phase === 'investigate') this.enterPhase('deploy');
    else if (this.phase === 'deploy') this.enterPhase('flow');
  }

  private finish(): void {
    if (this.ended || !this.sim) return;
    this.ended = true;
    this.phase = 'results';
    const t = tally(this.sim.items);
    const placed =
      Object.keys(this.dep).length +
      (this.used.gps ?? 0) +
      (this.used.cleanup ?? 0) +
      (this.used.reusables ?? 0);
    const total = Object.values(this.level.inventory).reduce((a, b) => a + (b ?? 0), 0);
    this.time.delayedCall(700, () =>
      this.scene.start('Results', { levelId: this.level.id, tally: t, used: placed, total }),
    );
  }

  // Equipment

  private tryPlace(slotId: string, kind: EquipmentKind): void {
    if (!isSlotKind(kind)) return;
    const result = place(this.level, this.dep, this.phase, slotId, kind);
    if (!result.ok) {
      sound.play('deny');
      return this.say(REJECT[result.reason]);
    }
    sound.play('place');
    const spot = this.map.containerPosition(slotId);
    burst(this, spot.x, spot.y, [0xffffff, 0xffe27a], 14, { speed: 140, depth: 12 });
    if (kind === 'boom') {
      this.say('Tap to flip it', 2200);
    }
    if (this.sim) syncEquipment(this.sim);
    this.map.syncEquipment(this.dep, this.orient);
    if (remaining(this.level, this.dep, kind) === 0) this.selected = null;
    this.refreshToolbar();
  }

  private releaseGps(src: PollutionSource): void {
    if (this.phase !== 'investigate' && this.phase !== 'deploy')
      return this.say('Only before the flow');
    if (remaining(this.level, this.dep, 'gps', this.used) <= 0) return this.say('None left');
    this.used.gps = (this.used.gps ?? 0) + 1;
    const track = scout(this.level, src.id, this.level.seed * 31 + this.used.gps);
    this.map.addTrack(track);
    sound.play('gps');
    const where =
      track.outcome === 'ocean'
        ? 'Straight to the ocean!'
        : track.outcome === 'snagged'
          ? 'Stuck on the bank'
          : 'Still going…';
    this.say(where, 2500);
    this.refreshToolbar();
  }

  private useReusables(src: PollutionSource): void {
    if (this.phase !== 'investigate' && this.phase !== 'deploy')
      return this.say('Only before the flow');
    if (this.reusableSources.has(src.id))
      return this.say(`${src.label} already switched to reusables.`);
    if (remaining(this.level, this.dep, 'reusables', this.used) <= 0) return this.say('None left');
    this.used.reusables = (this.used.reusables ?? 0) + 1;
    this.reusableSources.add(src.id);
    this.map.markReusable(src.id);
    sound.play('place');
    this.say('Less litter here!', 2200);
    if (remaining(this.level, this.dep, 'reusables', this.used) === 0) this.selected = null;
    this.refreshToolbar();
  }

  private useCleanup(x: number, y: number): boolean {
    if (!this.sim || this.phase !== 'flow') {
      this.say('Only during the flow');
      return true;
    }
    const slot = this.map.slotAt(x, y);
    const hotspot = this.map.hotspotAt(x, y);
    let removed: number | null;
    let at: { x: number; y: number };
    if (slot && (this.dep[slot.id] === 'trap' || this.dep[slot.id] === 'filter')) {
      removed = cleanup(this.sim, { kind: 'container', slotId: slot.id });
      at = this.map.containerPosition(slot.id);
    } else if (hotspot) {
      removed = cleanup(this.sim, { kind: 'hotspot', hotspotId: hotspot.id });
      at = this.map.hotspotCenter(hotspot);
    } else {
      return false;
    }
    if (removed === null) {
      sound.play('deny');
      this.say('None left');
    } else {
      sound.play('cleanup');
      this.map.showCrew(at.x, at.y);
      this.say(removed > 0 ? `+${removed}` : 'Nothing there yet');
      this.used = this.sim.used;
      if (remaining(this.level, this.dep, 'cleanup', this.used) <= 0) this.selected = null;
    }
    this.refreshToolbar();
    return true;
  }

  private bindInput(): void {
    this.input.on(
      'pointerdown',
      (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        sound.unlock();
        if (this.briefing) return this.closeBriefing();
        if (over.length > 0 || p.y > this.scale.height - TOOLBAR_HEIGHT) return;
        const x = p.worldX;
        const y = p.worldY;
        if (this.selected === 'cleanup' && this.useCleanup(x, y)) return;
        const slot = this.map.slotAt(x, y);
        if (slot && this.dep[slot.id] && this.phase === 'deploy') {
          this.startDrag(this.dep[slot.id]!, slot.id, p);
          return;
        }
        if (
          slot &&
          this.selected &&
          isSlotKind(this.selected) &&
          (this.phase === 'deploy' || this.phase === 'flow')
        ) {
          return this.tryPlace(slot.id, this.selected);
        }
        if (slot && this.dep[slot.id] && this.phase === 'flow')
          return this.say(REJECT['wrong-phase']);
        const src = this.map.sourceAt(x, y);
        if (src) {
          this.showInspect(src);
          if (this.selected === 'gps') this.releaseGps(src);
          else if (this.selected === 'reusables') this.useReusables(src);
          return;
        } else this.inspect.setVisible(false);
      },
    );

    this.input.on('pointermove', (p: Phaser.Input.Pointer) =>
      this.drag?.ghost.setPosition(p.worldX, p.worldY),
    );

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      d.ghost.destroy();
      const target = this.map.slotAt(p.worldX, p.worldY);
      const moved = Math.hypot(p.worldX - d.startX, p.worldY - d.startY) > 8;
      if (d.from === null) {
        if (!moved) this.select(d.kind);
        else if (target) this.tryPlace(target.id, d.kind);
        else this.say(REJECT['no-slot']);
      } else if (!moved) {
        // a click (not a drag) on a placed boom flips it
        if (rotateBoom(this.dep, this.orient, this.phase, d.from)) {
          sound.play('click');
          this.say('Flipped!');
        }
      } else if (target && target.id !== d.from) {
        const r = move(this.level, this.dep, this.phase, d.from, target.id);
        if (!r.ok) this.say(REJECT[r.reason]);
        else sound.play('place');
      } else if (!target) {
        remove(this.dep, this.phase, d.from);
        delete this.orient[d.from];
        sound.play('pickup');
        this.say(`${NAMES[d.kind]} back in your kit.`);
      }
      this.map.syncEquipment(this.dep, this.orient);
      this.refreshToolbar();
    });

    const kb = this.input.keyboard;
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].forEach((key, i) =>
      kb?.on(`keydown-${key}`, () => {
        const kind = [...this.cards.keys()][i];
        if (kind) this.select(kind);
      }),
    );
    kb?.on('keydown-ENTER', () => {
      if (!this.activateFocus()) this.onMainButton();
    });
    // Keyboard play: Tab / arrows move between places and spots, Delete takes equipment back.
    kb?.addCapture('TAB');
    kb?.on('keydown-TAB', (e: KeyboardEvent) => this.moveFocus(e.shiftKey ? -1 : 1));
    kb?.on('keydown-RIGHT', () => this.moveFocus(1));
    kb?.on('keydown-DOWN', () => this.moveFocus(1));
    kb?.on('keydown-LEFT', () => this.moveFocus(-1));
    kb?.on('keydown-UP', () => this.moveFocus(-1));
    kb?.on('keydown-DELETE', () => this.removeFocused());
    kb?.on('keydown-BACKSPACE', () => this.removeFocused());
    kb?.on('keydown-F', () => (this.map.showFlowArrows = !this.map.showFlowArrows));
    kb?.on('keydown-G', () => this.map.replayTrails());
    kb?.on('keydown-P', () => this.togglePause());
    kb?.on('keydown-SPACE', () => this.togglePause());
    kb?.on('keydown-X', () => this.toggleSpeed());
    kb?.on('keydown-R', () => this.scene.restart({ levelId: this.level.id }));
    kb?.on('keydown-M', () => this.say(sound.toggleMute() ? 'Sound off' : 'Sound on'));
    kb?.on('keydown-ESC', () => {
      if (this.phase === 'flow') this.togglePause();
      else this.selected = null;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.removeAllListeners();
      for (const evt of ['pointerdown', 'pointermove', 'pointerup']) this.input.off(evt);
    });
  }

  private canUse(kind: EquipmentKind): string | null {
    if (remaining(this.level, this.dep, kind, this.used) <= 0) return 'None left.';
    if (kind === 'gps' && this.phase !== 'investigate' && this.phase !== 'deploy')
      return 'Only before the flow';
    if (kind === 'reusables' && this.phase !== 'investigate' && this.phase !== 'deploy')
      return 'Only before the flow';
    if (kind === 'cleanup' && this.phase !== 'flow') return 'Only during the flow';
    if (isSlotKind(kind) && this.phase === 'investigate') return 'Press PLAN first';
    if (this.phase === 'results') return 'The level is over.';
    return null;
  }

  private select(kind: EquipmentKind): void {
    const problem = this.canUse(kind);
    if (problem) {
      sound.play('deny');
      return this.say(problem);
    }
    this.selected = this.selected === kind ? null : kind;
    this.focusIndex = -1;
    sound.play('click');
    if (this.selected) this.say(`${NAMES[kind]}: ${HELP[kind]}`, 3500);
    this.refreshToolbar();
  }

  private startDrag(kind: EquipmentKind, from: string | null, p: Phaser.Input.Pointer): void {
    const problem = from === null ? this.canUse(kind) : null;
    if (problem) {
      sound.play('deny');
      return this.say(problem);
    }
    if (!isSlotKind(kind)) return this.select(kind);
    const ghost = this.add
      .image(p.worldX, p.worldY, kind)
      .setScale(PIXEL * 1.2)
      .setAlpha(0.8)
      .setDepth(60);
    this.drag = { kind, from, ghost, startX: p.worldX, startY: p.worldY };
  }

  private togglePause(): void {
    if (this.phase !== 'flow') return;
    this.paused = !this.paused;
    this.pausedText.setVisible(this.paused);
    this.pauseButton.setText(this.paused ? '▶' : 'II');
  }

  private toggleSpeed(): void {
    if (this.phase !== 'flow') return;
    this.fast = !this.fast;
    this.speedButton.setText(this.fast ? '▸▸' : '▸');
  }

  // Scouting help: numbered steps, plus pulsing rings on neighbourhoods until the first bottle goes out.
  private buildScoutPanel(): void {
    this.hintFx = this.add.graphics().setDepth(43);
    this.hintLabel = this.add
      .text(0, 0, 'Tap!', TEXT_STYLES.label)
      .setOrigin(0.5)
      .setDepth(45)
      .setBackgroundColor('#2d2a26dd')
      .setPadding(6, 3, 6, 3)
      .setVisible(false);
  }

  private drawScoutHints(time: number): void {
    const scouting = this.phase === 'investigate' && !this.briefing;
    this.hintFx.clear();
    // Pulse every place until the player has tapped one.
    const showHint = scouting && this.inspected.size === 0 && !this.scene.isActive('Coach');
    this.hintLabel.setVisible(showHint);
    if (!showHint) return;
    const pulse = 0.5 + 0.5 * Math.sin(time / 200);
    const color = this.selected === 'gps' ? PALETTE.gpsPink : PALETTE.cream;
    this.hintFx.lineStyle(3, color, 0.4 + 0.6 * pulse);
    for (const src of this.level.sources)
      this.hintFx.strokeCircle(src.pos.x, src.pos.y, 44 + pulse * 6);
    const first = this.level.sources[0];
    if (first) this.hintLabel.setPosition(first.pos.x, first.pos.y + 62);
  }

  // Keyboard and screen-reader play

  private focusTargets(): FocusTarget[] {
    const targets: FocusTarget[] = [];
    const sel = this.selected;
    const sources = () => {
      for (const src of this.level.sources) {
        targets.push({
          x: src.pos.x,
          y: src.pos.y,
          describe: () => `${src.label}. ${PLACE_DESCRIPTIONS[src.look]}`,
          verb:
            sel === 'gps'
              ? 'learn about it and drop a GPS bottle'
              : sel === 'reusables'
                ? 'learn about it and switch it to reusables'
                : 'learn about it',
          activate: () => {
            this.showInspect(src);
            if (this.selected === 'gps') this.releaseGps(src);
            else if (this.selected === 'reusables') this.useReusables(src);
          },
        });
      }
    };
    if (this.phase === 'investigate') {
      sources();
    } else if (sel && isSlotKind(sel) && (this.phase === 'deploy' || this.phase === 'flow')) {
      for (const slot of this.level.slots) {
        if (slot.kind !== sel || this.dep[slot.id]) continue;
        targets.push({
          x: slot.pos.x,
          y: slot.pos.y,
          describe: () => `${NAMES[sel]} spot, ${this.describeSlot(slot)}`,
          verb: `place the ${NAMES[sel].toLowerCase()}`,
          activate: () => this.tryPlace(slot.id, sel),
        });
      }
    } else if (sel === 'cleanup' && this.phase === 'flow') {
      for (const [slotId, kind] of Object.entries(this.dep)) {
        if (kind !== 'trap' && kind !== 'filter') continue;
        const pos = this.map.containerPosition(slotId);
        const slot = this.level.slots.find((x) => x.id === slotId);
        const c = this.sim?.containers.find((x) => x.slotId === slotId);
        targets.push({
          x: pos.x,
          y: pos.y,
          describe: () =>
            `${NAMES[kind]}, ${slot ? this.describeSlot(slot) : ''}, holding ${c?.count ?? 0} of ${c?.capacity ?? 0}`,
          verb: 'send the cleanup crew',
          activate: () => this.useCleanup(pos.x, pos.y),
        });
      }
      for (const h of this.level.hotspots) {
        const pos = this.map.hotspotCenter(h);
        const stuck =
          this.sim?.items.filter((i) => i.state === 'retained' && i.holder === h.id).length ?? 0;
        targets.push({
          x: pos.x,
          y: pos.y,
          describe: () => `${h.label}, ${stuck} pieces of litter stuck`,
          verb: 'send the cleanup crew',
          activate: () => this.useCleanup(pos.x, pos.y),
        });
      }
    } else if (this.phase === 'deploy') {
      for (const [slotId, kind] of Object.entries(this.dep)) {
        const slot = this.level.slots.find((x) => x.id === slotId);
        if (!slot) continue;
        const pos = kind === 'trap' ? this.map.containerPosition(slotId) : slot.pos;
        targets.push({
          x: pos.x,
          y: pos.y,
          describe: () => `Placed ${NAMES[kind].toLowerCase()}, ${this.describeSlot(slot)}`,
          verb: kind === 'boom' ? 'flip it. Delete takes it back' : 'take it back',
          activate: () => {
            if (kind === 'boom') {
              rotateBoom(this.dep, this.orient, this.phase, slotId);
              this.map.syncEquipment(this.dep, this.orient);
              this.say(`Boom flipped. ${this.describeSlot(slot)}.`);
            } else {
              this.takeBack(slotId);
            }
          },
        });
      }
      sources();
    } else {
      sources();
    }
    return targets;
  }

  private moveFocus(dir: 1 | -1): void {
    if (this.briefing) return;
    const targets = this.focusTargets();
    if (targets.length === 0) {
      this.say('Nothing here');
      return;
    }
    this.focusIndex =
      this.focusIndex < 0
        ? dir === 1
          ? 0
          : targets.length - 1
        : (this.focusIndex + dir + targets.length) % targets.length;
    const t = targets[this.focusIndex]!;
    announce(`${t.describe()}. ${this.focusIndex + 1} of ${targets.length}. Enter to ${t.verb}.`);
  }

  private activateFocus(): boolean {
    if (this.briefing || this.focusIndex < 0) return false;
    const t = this.focusTargets()[this.focusIndex];
    if (!t) return false;
    t.activate();
    // The list may have changed (a spot got filled), so keep the index in range.
    const n = this.focusTargets().length;
    this.focusIndex = n === 0 ? -1 : Math.min(this.focusIndex, n - 1);
    return true;
  }

  private removeFocused(): void {
    if (this.phase !== 'deploy' || this.focusIndex < 0 || this.selected) return;
    const placed = Object.keys(this.dep);
    const slotId = placed[this.focusIndex];
    if (slotId) this.takeBack(slotId);
  }

  private takeBack(slotId: string): void {
    const kind = this.dep[slotId];
    if (!kind || !remove(this.dep, this.phase, slotId)) return;
    delete this.orient[slotId];
    sound.play('pickup');
    this.map.syncEquipment(this.dep, this.orient);
    this.refreshToolbar();
    this.say(`${NAMES[kind]} back in your kit.`);
  }

  private drawFocus(time: number): void {
    const g = this.focusFx;
    g.clear();
    if (this.focusIndex < 0 || this.briefing) return;
    const t = this.focusTargets()[this.focusIndex];
    if (!t) return;
    const pulse = 0.5 + 0.5 * Math.sin(time / 180);
    g.lineStyle(4, PALETTE.warn, 1);
    g.strokeCircle(t.x, t.y, 30 + pulse * 4);
    g.lineStyle(2, 0xffffff, 1);
    g.strokeCircle(t.x, t.y, 36 + pulse * 4);
  }

  // Plain-words location of a spot, for screen readers.
  private describeSlot(slot: Slot): string {
    if (slot.kind === 'bin' || slot.kind === 'filter') {
      const src = this.level.sources.find((x) => x.id === slot.sourceId);
      return `by ${src?.label ?? 'a neighbourhood'}`;
    }
    const seg = this.level.segments.find((x) => x.id === slot.segmentId);
    if (!seg || slot.s === undefined) return 'on the water';
    const frac = slot.s / segmentLength(seg);
    const where =
      seg.downstream === null && frac > 0.6
        ? 'close to the ocean'
        : frac < 0.33
          ? 'upstream'
          : 'mid-stream';
    if (slot.kind === 'trap') {
      const wide = (slot.coverage ?? 0.8) >= 0.8;
      const side = wide
        ? 'covers the whole width'
        : `covers the ${bankName(seg, slot.s, Math.sign(slot.offset ?? 0) || 1)} side`;
      return `across the water, ${where}, ${side}`;
    }
    const dir = this.orient[slot.id] ?? 1;
    return `on the water, ${where}, pushes litter to the ${bankName(seg, slot.s, dir)} bank`;
  }

  // Year-long levels: a twelve-month calendar strip under the top bar, with a marker for "now".
  private calendarCells: Phaser.GameObjects.Rectangle[] = [];

  private climate() {
    return CLIMATES[progress().climate];
  }

  private contentTop(): number {
    return this.level.year ? 102 : 74;
  }

  private buildCalendar(): void {
    this.calendarCells = [];
    if (!this.level.year) return;
    const { width } = this.scale;
    const c = this.climate();
    const x0 = 12;
    const cellW = (width - 24) / 12;
    const y = 66;
    this.add.rectangle(0, 64, width, 36, PALETTE.ink, 0.65).setOrigin(0).setDepth(40);
    const g = this.add.graphics().setDepth(42);
    c.months.forEach((rain, i) => {
      const cx = x0 + i * cellW;
      const cell = this.add
        .rectangle(cx + 1, y, cellW - 2, 32, PALETTE.cream, 0.9)
        .setOrigin(0)
        .setDepth(41)
        .setStrokeStyle(0, PALETTE.warn);
      this.calendarCells.push(cell);
      drawMonthIcon(g, cx + 22, y + 15, rain);
      this.add
        .text(cx + 42, y + 8, c.monthNames[i] ?? '', { ...TEXT_STYLES.small, fontSize: '14px' })
        .setDepth(42);
    });
  }

  private updateCalendar(t: number): void {
    if (this.calendarCells.length === 0) return;
    const month = this.sim ? monthAt(this.level.durationSeconds, t) : -1;
    this.calendarCells.forEach((cell, i) => {
      const now = i === month;
      cell
        .setStrokeStyle(now ? 4 : 0, PALETTE.warn)
        .setFillStyle(now ? 0xffffff : PALETTE.cream, now ? 1 : 0.9);
      cell.setAlpha(month >= 0 && i < month ? 0.5 : 1);
    });
  }

  // Briefing

  private showBriefing(): void {
    const { width, height } = this.scale;
    const panel = this.add.container(width / 2, (height - TOOLBAR_HEIGHT) / 2).setDepth(80);
    const lines = [
      `${this.level.number}. ${this.level.name.toUpperCase()}`,
      this.level.intro,
      `GOAL  ${Math.round(this.level.target * 100)}% kept out of the ocean`,
    ];
    const text = this.add
      .text(0, 0, lines.join('\n\n'), {
        ...TEXT_STYLES.body,
        fontSize: '34px',
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: 760 },
      })
      .setOrigin(0.5);
    const bg = this.add
      .rectangle(0, 0, text.width + 60, text.height + 50, PALETTE.cream, 0.97)
      .setRounded(26)
      .setStrokeStyle(5, PALETTE.accent);
    panel.add([bg, text]);
    this.briefing = panel;
    announce(lines.filter(Boolean).join('. '));
  }

  private closeBriefing(): void {
    this.briefing?.destroy();
    this.briefing = null;
    sound.play('click');
  }

  // Fits the top bar: the first shower, and how many more are coming.
  private shortForecast(): string {
    const [first, ...rest] = this.level.weather;
    if (!first) return 'Forecast: dry';
    const more = rest.length > 0 ? ` (+${rest.length} more)` : '';
    return `Forecast: ${INTENSITY_LABEL[first.intensity].toLowerCase()} at ${clock(first.at)}${more}`;
  }

  // HUD

  private buildTopBar(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, 64, PALETTE.ink, 0.8).setOrigin(0).setDepth(40);
    this.header = this.add.text(16, 8, '', TEXT_STYLES.bodyLight).setDepth(41);
    this.status = this.add.text(16, 36, '', TEXT_STYLES.smallLight).setDepth(41);
    this.weatherText = this.add.text(width - 560, 8, '', TEXT_STYLES.smallLight).setDepth(41);
    const barX = width - 430;
    this.add.rectangle(barX, 44, 300, 14, 0x000000, 0.5).setOrigin(0, 0.5).setDepth(41);
    this.progressFill = this.add
      .rectangle(barX, 44, 0, 14, PALETTE.accent)
      .setOrigin(0, 0.5)
      .setDepth(42);
    const tx = barX + 300 * this.level.target;
    this.add.rectangle(tx, 44, 3, 22, 0xffffff).setDepth(43);
    this.add
      .text(tx + 4, 30, `${Math.round(this.level.target * 100)}%`, {
        ...TEXT_STYLES.label,
        fontSize: '12px',
      })
      .setDepth(43);
    new Button(this, width - 52, 32, 84, 54, '⌂', () => this.scene.start('Title'), PALETTE.ink);
    // Messages sit top-right, just under the forecast, where they cover the least of the map.
    this.toast = this.add
      .text(width - 300, this.contentTop() - 2, '', {
        ...TEXT_STYLES.smallLight,
        fontSize: '26px',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: 540 },
      })
      .setOrigin(0.5, 0)
      .setDepth(45)
      .setBackgroundColor('#2d2a26dd')
      .setPadding(10, 5, 10, 5)
      .setVisible(false);
    this.inspect = this.add
      .text(0, 0, '', TEXT_STYLES.small)
      .setDepth(46)
      .setBackgroundColor('#f4ead2e0')
      .setPadding(10, 8, 10, 8)
      .setVisible(false);
    this.pausedText = this.add
      .text(width / 2, (height - TOOLBAR_HEIGHT) / 2, 'PAUSED', {
        ...TEXT_STYLES.title,
        align: 'center',
        color: PALETTE.textLight,
      })
      .setOrigin(0.5)
      .setDepth(70)
      .setBackgroundColor('#2d2a26cc')
      .setPadding(24, 16, 24, 16)
      .setVisible(false);
  }

  private buildToolbar(): void {
    const { width, height } = this.scale;
    const y = height - TOOLBAR_HEIGHT / 2;
    this.add
      .rectangle(0, height - TOOLBAR_HEIGHT, width, TOOLBAR_HEIGHT, PALETTE.cream)
      .setOrigin(0)
      .setDepth(48);
    this.add
      .rectangle(0, height - TOOLBAR_HEIGHT, width, 4, PALETTE.creamDark)
      .setOrigin(0)
      .setDepth(49);

    const kinds = EQUIPMENT_ORDER.filter((k) => (this.level.inventory[k] ?? 0) > 0);
    const cardW = kinds.length > 4 ? 110 : 150;
    kinds.forEach((kind, i) => {
      const x = 12 + i * (cardW + 4);
      const bg = this.add
        .rectangle(x, y, cardW, 80, PALETTE.creamDark)
        .setOrigin(0, 0.5)
        .setDepth(50)
        .setStrokeStyle(2, PALETTE.ink)
        .setInteractive({ useHandCursor: true });
      // Icon in the top half, scaled to fit its box; name below; count as a corner badge.
      const icon = this.add.image(x + cardW / 2, y - 18, kind).setDepth(51);
      const fit = Math.min((cardW - 44) / icon.width, 30 / icon.height, PIXEL * 1.4);
      icon.setScale(fit);
      const text = this.add
        .text(x + cardW / 2, y + 4, '', {
          ...TEXT_STYLES.small,
          fontSize: kinds.length > 4 ? '13px' : '14px',
          align: 'center',
          wordWrap: { width: cardW - 8 },
        })
        .setOrigin(0.5, 0)
        .setDepth(51);
      const badge = this.add
        .text(x + cardW - 4, y - 36, '', { ...TEXT_STYLES.label, fontSize: '13px' })
        .setOrigin(1, 0)
        .setDepth(52)
        .setBackgroundColor('#2d2a26')
        .setPadding(4, 1, 4, 1);
      // keyboard shortcut number
      this.add
        .text(x + 4, y - 36, `${i + 1}`, {
          ...TEXT_STYLES.small,
          fontSize: '12px',
          color: PALETTE.textDim,
        })
        .setDepth(52);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        sound.unlock();
        this.startDrag(kind, null, p);
      });
      this.cards.set(kind, { bg, text, badge, key: String(i + 1) });
    });

    const toggleY = height - TOOLBAR_HEIGHT - 36;
    new Button(this, 80, toggleY, 130, 52, 'FLOW', () => {
      this.map.showFlowArrows = !this.map.showFlowArrows;
    });
    new Button(this, 222, toggleY, 130, 52, 'TRAILS', () => this.map.replayTrails());
    this.mainButton = new Button(
      this,
      width - 125,
      y,
      220,
      64,
      '',
      () => this.onMainButton(),
      PALETTE.warn,
    );
    this.pauseButton = new Button(this, width - 300, y, 96, 64, 'II', () => this.togglePause());
    this.speedButton = new Button(this, width - 415, y, 110, 64, '▸', () => this.toggleSpeed());
    new Button(
      this,
      342,
      toggleY,
      90,
      52,
      '↻',
      () => this.scene.restart({ levelId: this.level.id }),
      PALETTE.ink,
    );
  }

  private refreshToolbar(): void {
    for (const [kind, card] of this.cards) {
      const left = remaining(this.level, this.dep, kind, this.used);
      card.text.setText(NAMES[kind]);
      card.badge.setText(`×${left}`);
      const usable = left > 0 && this.canUse(kind) === null;
      card.bg.setAlpha(usable ? 1 : 0.45);
      card.bg.setStrokeStyle(
        this.selected === kind ? 4 : 2,
        this.selected === kind ? PALETTE.warn : PALETTE.ink,
      );
    }
  }

  private updateHud(): void {
    this.header.setText(`${this.level.number}. ${this.level.name.toUpperCase()}`);
    const t = this.sim?.time ?? 0;
    const now = this.sim ? INTENSITY_LABEL[this.sim.conditions] : 'Dry';
    const next = forecast(this.level, t);
    const ahead =
      next && next.inSeconds > 0
        ? `   ·   ${INTENSITY_LABEL[next.intensity]} in ${Math.ceil(next.inSeconds)}s`
        : '';
    this.weatherText.setText(
      this.level.year
        ? this.sim
          ? now
          : `${this.climate().name} year`
        : this.sim
          ? `${now}${ahead}`
          : this.shortForecast(),
    );
    this.updateCalendar(t);
    if (this.sim) {
      const tl = tally(this.sim.items);
      const left = Math.max(0, this.level.durationSeconds - this.sim.time);
      this.status.setText(`${Math.round(performance(tl) * 100)}%    ${Math.ceil(left)}s`);
      this.progressFill.width = 300 * performance(tl);
    } else {
      this.status.setText('');
      this.progressFill.width = 0;
    }
    if (this.time.now > this.toastUntil) this.toast.setVisible(false);
  }

  private say(message: string, ms = 2400): void {
    announce(message);
    this.toast.setText(message).setVisible(true);
    this.toastUntil = this.time.now + ms;
  }

  // Qualitative info only, so players reason about it rather than calculate.
  private showInspect(src: PollutionSource): void {
    this.inspected.add(src.id);
    const amount = src.rate >= 0.55 ? 'a lot' : src.rate >= 0.4 ? 'a medium amount' : 'a little';
    const rain =
      src.runoffResponse >= 0.85
        ? 'almost all of it (paved)'
        : src.runoffResponse >= 0.55
          ? 'a good share'
          : 'only some (the ground soaks up rain)';
    const seg = this.level.segments.find((s) => s.id === src.entry.segmentId);
    const frac = seg ? src.entry.s / segmentLength(seg) : 0;
    const where =
      seg?.downstream === null && frac > 0.6
        ? 'close to the ocean'
        : frac < 0.33
          ? 'upstream'
          : 'mid-stream';
    const spots = this.level.slots
      .filter((sl) => sl.sourceId === src.id)
      .map((sl) => (sl.kind === 'bin' ? 'trash bin' : 'storm drain filter'));
    const n = src.rate >= 0.55 ? 3 : src.rate >= 0.4 ? 2 : 1;
    const full = [src.label, PLACE_DESCRIPTIONS[src.look], amount, rain, where, ...spots];
    const lines = [
      src.label.toUpperCase(),
      `litter  ${'●'.repeat(n)}${'○'.repeat(3 - n)}`,
      ...(this.reusableSources.has(src.id) ? ['✓ reusables'] : []),
    ];
    announce(full.join('. '));
    const panelW = 220;
    const panelH = 40 + lines.length * 24;
    const y = Math.max(src.pos.y - 30, this.contentTop());
    const rightX = Math.min(src.pos.x + 40, this.scale.width - panelW - 20);
    // don't let the panel land on top of another un-scouted place: flip to the left if it would
    const covers = (x: number) =>
      this.level.sources.some(
        (other) =>
          other.id !== src.id &&
          other.pos.x > x - 36 &&
          other.pos.x < x + panelW + 36 &&
          other.pos.y > y - 36 &&
          other.pos.y < y + panelH + 36,
      );
    const x = covers(rightX) ? Math.max(20, src.pos.x - 40 - panelW) : rightX;
    this.inspect.setText(lines.join('\n')).setWordWrapWidth(220).setPosition(x, y).setVisible(true);
  }
}

interface FocusTarget {
  x: number;
  y: number;
  describe: () => string;
  verb: string;
  activate: () => void;
}

// Which compass side of the channel a lateral direction (+1 or -1) points to.
function bankName(seg: Segment, s: number, side: number): string {
  const { tangent } = pointAt(seg, s);
  const nx = -tangent.y * side;
  const ny = tangent.x * side;
  if (Math.abs(ny) >= Math.abs(nx)) return ny < 0 ? 'north' : 'south';
  return nx < 0 ? 'west' : 'east';
}

// What each kind of place is, in a sentence. Matches the litter mix in tuning.ts.
const PLACE_DESCRIPTIONS: Record<PollutionSource['look'], string> = {
  houses: 'Homes. A steady trickle of everyday litter.',
  store: 'A shop. Bottles, bags and wrappers.',
  school: 'A school. Balls and toys along with the usual litter.',
  park: 'A park. Balls and toys, and grass that soaks up some of the rain.',
  apartments: 'Apartment blocks. Lots of people, lots of litter.',
  lot: 'A big parking lot. All pavement, so rain sweeps it clean.',
  market: 'A market. Bottles, bags and wrappers.',
};

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
