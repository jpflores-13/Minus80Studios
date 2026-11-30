import Phaser from 'phaser';

interface PluginInternals {
  manager: { queue: KeyboardEvent[] };
  isActive(): boolean;
  update(): void;
}

/**
 * Phaser 4.2.1 replays its whole key queue every time another key event arrives in the same frame,
 * so quick presses were handled several times (menus skipped rows, endings skipped pages). This
 * gives each scene's keyboard plugin every event exactly once.
 */
export function installKeyFix(): void {
  const proto = Phaser.Input.Keyboard.KeyboardPlugin.prototype as unknown as PluginInternals;
  const original = proto.update;
  const seenBy = new WeakMap<object, WeakSet<KeyboardEvent>>();
  proto.update = function (this: PluginInternals) {
    if (!this.isActive()) return;
    let seen = seenBy.get(this);
    if (!seen) seenBy.set(this, (seen = new WeakSet()));
    const all = this.manager.queue;
    const fresh = all.filter((e) => !seen.has(e));
    if (fresh.length === 0) return;
    fresh.forEach((e) => seen.add(e));
    this.manager.queue = fresh;
    try {
      original.call(this);
    } finally {
      // A handler may have restarted the scene; never lose events other scenes still need.
      this.manager.queue = all;
    }
  };
}
