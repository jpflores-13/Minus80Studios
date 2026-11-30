import type { LevelConfig } from './types';

// Everything at once: lookalikes, open water, and something bigger patrolling the dark.
export const level6: LevelConfig = {
  id: 'level-6',
  number: 6,
  name: 'The Sixth Sense',
  objective: {
    kind: 'eat',
    materials: ['worm', 'larva', 'beetle', 'aquaWorm', 'aquaLarva'],
    count: 16,
  },
  timeLimit: 160,
  predators: [
    {
      route: [
        [17, 7],
        [12, 7],
        [12, 12],
        [17, 12],
      ],
    },
    {
      route: [
        [37, 9],
        [42, 9],
        [42, 14],
        [37, 14],
      ],
    },
  ],
  prompts: [
    {
      at: 'start',
      text: 'You are not the only hunter.',
    },
    { at: 'firstTouch', text: 'Touch twice.' },
    { at: 'firstId', text: 'Food! Bite it.' },
    { at: 'firstRock', text: 'Not food.' },
    {
      at: 'firstPredator',
      text: 'A hunter! Get away!',
    },
    {
      at: 'firstSwim',
      text: 'Water. SNIFF it out.',
    },
    { at: 'firstBubble', text: 'Your bubble found something.' },
    { at: 'firstEat', text: 'Yum!' },
    { at: 'firstDig', text: 'Push soil to dig.' },
    {
      at: 'focus',
      text: 'FOCUS tells threat from food.',
    },
    { at: 'special', text: 'Special ready!' },
  ],
  stars: [2200, 3600, 5200],
  map: [
    'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO',
    'O...##...##...##...##...##...##...##...##..l##.b.O',
    'O.P.##.o...w.o..w..##..............w.............O',
    'O...##...##...##...##...##T..##o..##...##...##...O',
    'O#.####.#########.####b########################.#O',
    'O#.####.#########.####.########################.#O',
    'O...##...##.o.##...##...##...##..l##...##...##...O',
    'O.......o##...##.S.##..T##........##......w.##...O',
    'O...##...##...##...##...##.l.##...##...##...##...O',
    'O###########.####b####.####.####.####S####.####.#O',
    'O###########.####.####.####.####.#########.####.#O',
    'O...##...##.T.##...##...##..w##...##...##...##...O',
    'O.......l.l........##........##........##...##...O',
    'O...##o..##...##...##...##...##...##...##...##...O',
    'O#.##################################.####.####.#O',
    'O#.##########################~~~~~~~~~~~~~~~~~~~~O',
    'O...##...##...##...##...##...~~~~~~~~~~~~~~~~~~~~O',
    'O........##.............##...~~~~~~~~~~~~~~a~~~~~O',
    'O...##...##...##...##.o.##...~~~~~~~~~~~~~~~~~~~~O',
    'O######w####.#########.######~~~~~~~~~~~~~~~~~~~~O',
    'O######.####.#########.######~~~~~~~~~~~~~~~~~~~~O',
    'O.b.##...##...##...##...##...~~~~q~~~a~a~~~~~~~~~O',
    'O............w##..T........T.~~~~~~~~~~~~~~~~~~~~O',
    'O..o##..w##T..##...##...##...~~~a~~~~~~~q~~~~~~~~O',
    'O############################~~~~~~q~~~~~~~~~~~~~O',
    'O################################################O',
    'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO',
  ],
};
