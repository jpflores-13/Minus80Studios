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
  game: 'dr-anti-crispr',
  font: '"Courier New", ui-monospace, Menlo, monospace',
  text: '#f4f0ff',
  ink: '#080614',
  panel: 0x161235,
  accent: 0xf2b632,
  good: 0x9ff0d0,
  reduced: () => progress().reducedEffects,
  onStep: () => sound.play('pickup'),
};
