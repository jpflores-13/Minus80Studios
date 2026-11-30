import { sound } from '../audio/Sound';
import { settings } from '../config/settings';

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
  game: 'snail-assassin',
  font: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  text: '#e8f4f2',
  ink: '#06192b',
  panel: 0x06192b,
  accent: 0x5fd3c6,
  good: 0xffd36b,
  reduced: () => settings().reducedEffects,
  onStep: () => sound.play('confirm'),
};
