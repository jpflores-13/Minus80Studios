import { describe, expect, it } from 'vitest';
import { CELEBRATE_SEC, stepText, TutorialLogic } from '../src/ui/tutorialLogic';

describe('tutorial', () => {
  it('waits for the player forever, then celebrates and moves on', () => {
    let did = false;
    const t = new TutorialLogic([
      { text: 'a', done: () => did },
      { text: 'b', done: () => true },
    ]);
    for (let i = 0; i < 1000; i++) expect(t.update(0.1)).toBeNull();
    did = true;
    expect(t.update(0.1)).toBe('completed');
    expect(t.update(CELEBRATE_SEC + 0.1)).toBe('next');
    expect(t.update(0.1)).toBeNull();
    expect(t.update(0.6)).toBe('completed');
    expect(t.update(CELEBRATE_SEC + 0.1)).toBe('finished');
  });

  it('can be skipped at any time', () => {
    const t = new TutorialLogic([{ text: 'a', done: () => false }]);
    t.skip();
    expect(t.finished && t.skipped).toBe(true);
    expect(t.update(1)).toBeNull();
  });

  it('shows words for the control being used', () => {
    const step = { text: { touch: 'Tap', keys: 'Press' }, done: () => false };
    expect(stepText(step, 'touch')).toBe('Tap');
    expect(stepText(step, 'pad')).toBe('Press');
  });
});
