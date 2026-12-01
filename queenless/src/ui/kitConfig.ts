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
  game: 'queenless',
  font: 'Georgia, "Times New Roman", serif',
  text: '#f6ead0',
  ink: '#1a120a',
  panel: 0x1a120a,
  accent: 0xe8b84b,
  good: 0x9bc27a,
  reduced: () => progress().reducedEffects,
  onStep: () => sound.play('deliver'),
};
