// Pure tutorial logic: a list of "do this" steps. A step only ends when the player has done the
// thing (there is no timer and no way to fail), then a short celebration, then the next one.

export type InputKind = 'touch' | 'keys' | 'pad';

export interface TutorialStep {
  /** Short prompt (aim for 8 words). Different input methods can have different words. */
  text: string | Partial<Record<InputKind, string>>;
  /** True once the player has done it. */
  done: () => boolean;
  /** Called once when the step begins. */
  enter?: () => void;
  /** Where to point, in world coordinates of the play scene (or screen coordinates if `screen`). */
  target?: () => { x: number; y: number; r?: number; screen?: boolean } | null;
}

export const CELEBRATE_SEC = 0.7;
export const MIN_STEP_SEC = 0.5;

export function stepText(step: TutorialStep, input: InputKind): string {
  if (typeof step.text === 'string') return step.text;
  return step.text[input] ?? step.text.keys ?? step.text.touch ?? '';
}

export class TutorialLogic {
  index = 0;
  finished = false;
  skipped = false;
  /** Seconds left celebrating the step just completed (0 = waiting for the player). */
  celebrating = 0;
  private age = 0;

  constructor(readonly steps: TutorialStep[]) {
    if (steps.length === 0) this.finished = true;
    else steps[0]!.enter?.();
  }

  get current(): TutorialStep | null {
    return this.finished ? null : (this.steps[this.index] ?? null);
  }

  update(dt: number): 'completed' | 'next' | 'finished' | null {
    if (this.finished) return null;
    if (this.celebrating > 0) {
      this.celebrating -= dt;
      if (this.celebrating > 0) return null;
      this.celebrating = 0;
      this.index++;
      this.age = 0;
      if (this.index >= this.steps.length) {
        this.finished = true;
        return 'finished';
      }
      this.steps[this.index]!.enter?.();
      return 'next';
    }
    this.age += dt;
    if (this.age < MIN_STEP_SEC || !this.steps[this.index]!.done()) return null;
    this.celebrating = CELEBRATE_SEC;
    return 'completed';
  }

  skip(): void {
    this.finished = true;
    this.skipped = true;
  }
}
