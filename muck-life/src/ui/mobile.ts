// Phones shrink the 1280×720 canvas to about half size, which made 16 px text unreadable.

/** True on a phone-sized touch screen. */
export function isPhone(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse && Math.min(window.innerWidth, window.innerHeight) < 560;
}

/** The smallest font size (game px) allowed on this screen. */
export function minFontPx(): number {
  return isPhone() ? 21 : 0;
}
