import { sound } from '../audio/Sound';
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
  game: 'starstruck',
  font: '"Courier New", ui-monospace, Menlo, monospace',
  text: '#f6eee2',
  ink: '#0c0f13',
  panel: 0x171c22,
  accent: 0xebc478,
  good: 0x8fd9b6,
  reduced: () => progress().reducedEffects,
  onStep: () => sound.play('combo'),
};
