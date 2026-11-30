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
  game: 'downstream',
  font: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  text: '#2d2a26',
  ink: '#fbf6ea',
  panel: 0xf4ead2,
  accent: 0x2f8f6f,
  good: 0xd9603b,
  reduced: () => progress().reducedEffects,
  onStep: () => sound.play('star'),
};
