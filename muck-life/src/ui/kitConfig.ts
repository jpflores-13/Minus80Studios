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
  game: 'muck-life',
  font: '"Trebuchet MS", "Avenir Next Rounded", system-ui, sans-serif',
  text: '#f4e8ce',
  ink: '#14110e',
  panel: 0x1f1b17,
  accent: 0xe8bd72,
  good: 0x70dab8,
  reduced: () => progress().reducedMotion,
  onStep: () => sound.play('roi'),
};
