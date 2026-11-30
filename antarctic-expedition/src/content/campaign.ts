import type { ScaleId } from './organisms';

export type ExpeditionKind = 'dive' | 'oneDrop' | 'reconstruct';

export interface ExpeditionDef {
  id: string;
  number: number;
  title: string;
  narrative: string;
  kind: ExpeditionKind;
  /** For 'dive' expeditions: which wildlife are emphasized and the scale sampled next. */
  diveNextScale?: ScaleId;
  /** For 'oneDrop' expeditions: which scale's round to play. */
  scaleId?: ScaleId;
}

/** The seven-expedition campaign, roughly nine minutes played straight through. */
export const CAMPAIGN: ExpeditionDef[] = [
  {
    id: 'beneath-the-ice',
    number: 1,
    title: 'Beneath the Ice',
    narrative: 'Dive in. Photograph everything.',
    kind: 'dive',
    diveNextScale: 'drop',
  },
  {
    id: 'songs-in-the-deep',
    number: 2,
    title: 'Songs in the Deep',
    narrative: 'Strange calls below. Get close, gently.',
    kind: 'dive',
    diveNextScale: 'hidden',
  },
  {
    id: 'the-living-ocean',
    number: 3,
    title: 'The Living Ocean',
    narrative: 'Penguins, icefish, krill. Find them all.',
    kind: 'dive',
    diveNextScale: 'microbial',
  },
  {
    id: 'one-drop',
    number: 4,
    title: 'One Drop',
    narrative: 'One drop of seawater. What lives in it?',
    kind: 'oneDrop',
    scaleId: 'drop',
  },
  {
    id: 'invisible-giants',
    number: 5,
    title: 'Invisible Giants',
    narrative: 'Tiny glowing cells, under special light.',
    kind: 'oneDrop',
    scaleId: 'microbial',
  },
  {
    id: 'beyond-the-lens',
    number: 6,
    title: 'Beyond the Lens',
    narrative: 'Smaller still: viruses.',
    kind: 'oneDrop',
    scaleId: 'viral',
  },
  {
    id: 'into-the-unknown',
    number: 7,
    title: 'Into the Unknown',
    narrative: 'The smallest of all. Pick the clear ones.',
    kind: 'reconstruct',
  },
];
