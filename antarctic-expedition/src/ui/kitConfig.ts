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
  game: 'antarctic-expedition',
  font: 'Georgia, "Times New Roman", serif',
  text: '#e6f4f5',
  ink: '#040f17',
  panel: 0x071e2d,
  accent: 0xf2c978,
  good: 0x68e3b2,
  reduced: () => progress().reducedEffects,
  onStep: () => sound.play('capture'),
};
