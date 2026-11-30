import type { SessionConfig, LevelMeta } from './types';
import {
  ALL_FEATURES,
  baseConfig,
  matureRhizome,
  NO_FEATURES,
  scheduleRootWaves,
} from './builders';

// The seven-level campaign. Durations follow the brief (≈ 8.9 min straight through at standard
// timers). Growth boosts and compressed delays are gameplay abstractions, documented in
// docs/SCIENCE_TO_GAMEPLAY.md; the *ordering* of events (tips → laterals later, rhizome → roots
// later, pools fading with maturation, pools persisting at night) follows the paper.

export const CAMPAIGN_META: LevelMeta[] = [
  {
    index: 0,
    name: 'Welcome to the Muck',
    briefing: ['Oxygen glows on your camera. Catch it.'],
    scienceNote: 'Cattails breathe through air channels. Some oxygen leaks into the mud.',
  },
  {
    index: 1,
    name: 'Root Rush',
    briefing: ['Root tips race ahead. Chase them.'],
    scienceNote: 'Around new roots, oxygen faded from each spot in about 4 days.',
  },
  {
    index: 2,
    name: 'Branching Out',
    briefing: ['Roots sprout branches. Their glow lasts and lasts.'],
    scienceNote: 'Around lateral roots, oxygen lasted about 3 weeks on average.',
  },
  {
    index: 3,
    name: 'The Underground',
    briefing: ['A rhizome tunnels sideways. Roots follow it.'],
    scienceNote: 'New roots burst from rhizomes 3–7 days after the rhizome grew in. Sped up here.',
  },
  {
    index: 4,
    name: 'Night Shift',
    briefing: ['The sun is setting. What happens to the oxygen?'],
    scienceNote: 'The study found oxygen around growing roots all night long.',
  },
  {
    index: 5,
    name: 'Muck Chemistry',
    briefing: ['Hungry mud eats oxygen. Watch it happen.'],
    scienceNote: 'In root-free mud, added oxygen was gone in about 1.5 hours.',
  },
  {
    index: 6,
    name: 'The Big Bloom',
    briefing: ['Everything grows at once. Catch it all.'],
    scienceNote: 'Growth, not daylight, drove most of the oxygen change.',
  },
];

export function campaignLevel(index: number, seed = 1000 + index): SessionConfig {
  const b = baseConfig();
  switch (index) {
    case 0:
      return {
        ...b,
        id: 'level1',
        title: 'Welcome to the Muck',
        duration: 50,
        hoursPerSecond: 1.6,
        warmupHours: 8,
        growth: {
          growthBoost: 2.2,
          lateralsEnabled: false,
          rhizomeRoots: false,
          maxGrowingRoots: 4,
        },
        setup: (plant, rng, t0) => {
          const { seg, nodes } = matureRhizome(plant, 160, 1120, 236, t0 - 600);
          scheduleRootWaves(plant, rng, seg, nodes, t0, 90, 11, [1, 2]);
        },
        distractorRate: 0.15,
        distractorStartSec: 22,
        objectives: [{ kind: 'observations', n: 6 }],
        targetScore: 2600,
        tips: [
          { at: 24, text: 'Odd speckles? Not oxygen. Skip them.' },
          { at: 36, text: '✓ means already recorded.' },
        ],
        seed,
      };
    case 1:
      return {
        ...b,
        id: 'level2',
        title: 'Root Rush',
        duration: 65,
        hoursPerSecond: 2,
        warmupHours: 10,
        growth: {
          growthBoost: 2.6,
          lateralsEnabled: false,
          rhizomeRoots: false,
          maxGrowingRoots: 7,
        },
        setup: (plant, rng, t0) => {
          const { seg, nodes } = matureRhizome(plant, 120, 1160, 232, t0 - 600);
          scheduleRootWaves(plant, rng, seg, nodes, t0, 150, 7, [1, 3]);
        },
        distractorRate: 0.25,
        distractorStartSec: 8,
        objectives: [
          { kind: 'observations', n: 10 },
          { kind: 'tracked', n: 3 },
        ],
        targetScore: 8000,
        tips: [{ at: 10, text: 'Tip moved? Catch it again!' }],
        music: 'rush',
        seed,
      };
    case 2:
      return {
        ...b,
        id: 'level3',
        title: 'Branching Out',
        duration: 70,
        hoursPerSecond: 2,
        warmupHours: 70,
        growth: {
          growthBoost: 2.2,
          lateralDelayHours: 52,
          rhizomeRoots: false,
          maxGrowingRoots: 6,
        },
        setup: (plant, rng, t0) => {
          const { seg, nodes } = matureRhizome(plant, 140, 1140, 234, t0 - 600);
          scheduleRootWaves(plant, rng, seg, nodes, t0, 60, 22, [1, 1]);
          scheduleRootWaves(plant, rng, seg, nodes, t0 + 80, 120, 30, [1, 1]);
        },
        features: { ...NO_FEATURES, scan: true },
        distractorRate: 0.25,
        objectives: [
          { kind: 'observations', n: 10 },
          { kind: 'lateral', n: 4 },
          { kind: 'streak', n: 4 },
        ],
        targetScore: 7000,
        tips: [
          { at: 3, text: 'Branches! Big glow, long life.' },
          { at: 14, text: 'SCAN shows what is worth catching.' },
        ],
        seed,
      };
    case 3:
      return {
        ...b,
        id: 'level4',
        title: 'The Underground',
        duration: 75,
        hoursPerSecond: 2,
        warmupHours: 6,
        growth: {
          growthBoost: 2.8,
          adventitiousDelayHours: 22,
          lateralDelayHours: 70,
          maxGrowingRoots: 7,
        },
        setup: (plant) => {
          const start = 90;
          plant.addRhizome(start, 236, 1, -10);
        },
        imagingExpands: true,
        features: { ...NO_FEATURES, scan: true },
        distractorRate: 0.22,
        objectives: [
          { kind: 'observations', n: 9 },
          { kind: 'apex', n: 2 },
          { kind: 'fresh', n: 2 },
        ],
        targetScore: 7500,
        tips: [
          { at: 3, text: 'Follow the rhizome tip.' },
          { at: 14, text: 'New roots sprout behind it.' },
        ],
        seed,
      };
    case 4:
      return {
        ...b,
        id: 'level5',
        title: 'Night Shift',
        duration: 75,
        hoursPerSecond: 0.6,
        startHour: 13,
        warmupHours: 30,
        dayNight: true,
        nightTwist: true,
        nightBonus: true,
        growth: { growthBoost: 6, lateralDelayHours: 28, rhizomeRoots: false, maxGrowingRoots: 7 },
        setup: (plant, rng, t0) => {
          const { seg, nodes } = matureRhizome(plant, 150, 1130, 232, t0 - 600);
          scheduleRootWaves(plant, rng, seg, nodes, t0, 30, 9, [1, 2]);
          scheduleRootWaves(plant, rng, seg, nodes, t0 + 30, 50, 12, [1, 2]);
        },
        features: { ...NO_FEATURES, scan: true, timelapse: true },
        distractorRate: 0.22,
        objectives: [
          { kind: 'observations', n: 10 },
          { kind: 'night', n: 4 },
        ],
        targetScore: 10000,
        tips: [
          { at: 2, text: 'Lights out at 19:00.' },
          { at: 36, text: 'LAPSE replays two days.' },
        ],
        music: 'night',
        seed,
      };
    case 5:
      return {
        ...b,
        id: 'level6',
        title: 'Muck Chemistry',
        duration: 90,
        hoursPerSecond: 1.5,
        startHour: 8,
        warmupHours: 60,
        dayNight: true,
        nightBonus: true,
        growth: {
          growthBoost: 2.6,
          lateralDelayHours: 50,
          adventitiousDelayHours: 30,
          rhizomeMaxLength: 260,
        },
        field: { consumption: 2.0 },
        setup: (plant, rng, t0) => {
          const { seg, nodes } = matureRhizome(plant, 140, 760, 232, t0 - 600);
          scheduleRootWaves(plant, rng, seg, nodes, t0, 150, 45, [1, 1]);
          plant.addRhizome(760, 236, 1, t0 + 20);
        },
        features: { ...ALL_FEATURES, chemistry: true, roi: true },
        distractorRate: 0.25,
        objectives: [
          { kind: 'observations', n: 10 },
          { kind: 'roi', n: 2 },
        ],
        targetScore: 11000,
        tips: [
          { at: 2, text: 'Tap ROI, then tap beside a root tip.' },
          { at: 34, text: 'LEVEL: pickier camera, more points.' },
        ],
        seed,
      };
    default:
      return {
        ...b,
        id: 'level7',
        title: 'The Big Bloom',
        duration: 120,
        hoursPerSecond: 1.5,
        startHour: 9,
        warmupHours: 60,
        dayNight: true,
        nightBonus: true,
        growth: {
          growthBoost: 2.6,
          lateralDelayHours: 55,
          adventitiousDelayHours: 26,
          maxGrowingRoots: 8,
          rhizomeMaxLength: 200,
        },
        setup: (plant, rng, t0) => {
          const a = matureRhizome(plant, 80, 420, 230, t0 - 600, 0);
          const c = matureRhizome(plant, 1200, 860, 238, t0 - 600, 1);
          scheduleRootWaves(plant, rng, a.seg, a.nodes, t0, 200, 75, [1, 1]);
          scheduleRootWaves(plant, rng, c.seg, c.nodes, t0, 200, 75, [1, 1]);
          plant.addRhizome(420, 232, 1, t0 + 60, 0);
          plant.addRhizome(860, 240, -1, t0 + 75, 1);
        },
        features: ALL_FEATURES,
        distractorRate: 0.3,
        objectives: [
          { kind: 'score', n: 8000 },
          { kind: 'observations', n: 16 },
          { kind: 'lateral', n: 2 },
          { kind: 'apex', n: 1 },
          { kind: 'night', n: 3 },
        ],
        targetScore: 16000,
        tips: [{ at: 2, text: 'Go!' }],
        music: 'bloom',
        seed,
      };
  }
}

export const CAMPAIGN_LENGTH = CAMPAIGN_META.length;
