import { describe, expect, it } from 'vitest';
import { CHORDS, EIGHTHS_PER_BAR, harp, TUNE } from '../src/audio/tune';

describe('the tune', () => {
  it('fills every bar exactly', () => {
    for (const b of TUNE)
      expect(b.lead.reduce((sum, [, len]) => sum + len, 0)).toBe(EIGHTHS_PER_BAR);
    expect(TUNE).toHaveLength(24);
  });

  it('stays in D dorian', () => {
    const scale = new Set([2, 4, 5, 7, 9, 11, 0]);
    for (const b of TUNE) {
      for (const [m] of b.lead) if (m) expect(scale.has(m % 12)).toBe(true);
      for (const m of harp(b.chord)) expect(scale.has(m % 12)).toBe(true);
    }
  });

  it('starts every bar on a note of its chord', () => {
    for (const b of TUNE) {
      const first = b.lead[0]![0] % 12;
      expect(CHORDS[b.chord].map((m) => m % 12)).toContain(first);
    }
  });
});
