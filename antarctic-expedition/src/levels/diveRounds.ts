import { WILDLIFE_ORDER } from '../content/wildlife';
import type { ScaleId } from '../content/organisms';
import type { DiveConfig, SpawnEntry } from '../systems/dive';

/** Builds a DIVE expedition. The water sample collected feeds the following ONE DROP round. */
export function diveRoundFor(id: string, name: string, nextScale: ScaleId): DiveConfig {
  const spawnTable: SpawnEntry[] = WILDLIFE_ORDER.map((speciesId) => ({ speciesId, weight: 1 }));
  return {
    id,
    name,
    fieldWidth: 1200,
    fieldHeight: 570,
    durationSeconds: 60,
    battery: 8,
    diverSpeed: 190,
    spawnTable,
    maxWildlife: 6,
    spawnRate: 0.6,
    sampleSite: { x: 170, y: 480, radius: 74, scaleId: nextScale },
  };
}
