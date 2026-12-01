// RIDGERUNNER.'s tune: an original woodland lilt in D dorian, 6/8, written for this game.
// 24 bars (A A' B), as [MIDI note, length in eighths]; 0 is a rest. Pure data, checked by tests.

export type Note = readonly [midi: number, eighths: number];
export type Chord = 'Dm' | 'C' | 'G' | 'F' | 'Am';
export interface Bar {
  chord: Chord;
  lead: readonly Note[];
}

export const EIGHTHS_PER_BAR = 6;
/** Seconds per eighth note. */
export const EIGHTH = 0.34;

/** Root, third, fifth, around the bottom of the harp. */
export const CHORDS: Record<Chord, readonly [number, number, number]> = {
  Dm: [50, 53, 57],
  C: [48, 52, 55],
  G: [43, 47, 50],
  F: [53, 57, 60],
  Am: [45, 48, 52],
};

const bar = (chord: Chord, ...lead: Note[]): Bar => ({ chord, lead });

const A: Bar[] = [
  bar('Dm', [69, 2], [71, 1], [74, 3]),
  bar('Dm', [74, 1], [71, 1], [69, 1], [65, 3]),
  bar('C', [67, 2], [69, 1], [67, 1], [64, 2]),
  bar('G', [62, 3], [67, 3]),
  bar('Dm', [69, 2], [71, 1], [74, 2], [76, 1]),
  bar('F', [77, 2], [76, 1], [72, 3]),
];

export const TUNE: Bar[] = [
  ...A,
  bar('C', [76, 1], [74, 1], [72, 1], [67, 2], [64, 1]),
  bar('Dm', [62, 4], [0, 2]),
  ...A,
  bar('Am', [76, 2], [72, 1], [69, 2], [71, 1]),
  bar('Dm', [74, 4], [0, 2]),
  bar('F', [81, 3], [77, 2], [79, 1]),
  bar('C', [79, 2], [76, 1], [72, 3]),
  bar('G', [74, 2], [76, 1], [79, 2], [76, 1]),
  bar('Dm', [74, 3], [69, 3]),
  bar('F', [77, 2], [79, 1], [81, 2], [79, 1]),
  bar('C', [76, 2], [74, 1], [72, 3]),
  bar('G', [71, 2], [74, 1], [67, 2], [69, 1]),
  bar('Am', [69, 4], [0, 2]),
];

/** The harp's six plucks in a bar: root, fifth, octave, third above, octave, fifth. */
export function harp(chord: Chord): number[] {
  const [root, third, fifth] = CHORDS[chord];
  return [root, fifth, root + 12, third + 12, root + 12, fifth];
}
