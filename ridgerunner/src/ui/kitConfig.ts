import { progress } from '../config/progress';

/** This game's look and hooks for the tutorial coach and shared effects (see studio/kit). */
export const KIT: {
  game: string;
  font: string;
  text: string;
  ink: string;
  panel: number;
  accent: number;
  good: number;
  reduced: () => boolean;
  onStep?: () => void;
} = {
  game: 'ridgerunner',
  font: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  text: '#e9e3d1',
  ink: '#14201a',
  panel: 0x14201a,
  accent: 0xd9b27c,
  good: 0x8fc98a,
  reduced: () => progress().reducedEffects,
};
