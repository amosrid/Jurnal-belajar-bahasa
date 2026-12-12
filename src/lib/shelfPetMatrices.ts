import type { CompanionPose, CompanionSpecies } from './companion';

export const SPRITE_WIDTH = 32;
export const SPRITE_HEIGHT = 26;

export const SPRITE_PALETTE: Readonly<Record<string, string>> = {
  O: '#2a1a13', // Warm dark espresso outline
  D: '#20140f', // Deep espresso-black fur (paws, belly, nose, eyes, fox tips)
  P: '#3e2920', // Soft dark brown paw / inner-ear highlight
  C: '#b5a08f', // Warm claw tip highlights
  R: '#cc5824', // Red Panda rust-orange mid coat
  H: '#ea8646', // Red Panda golden-ginger highlight & tail rings
  S: '#993914', // Deep russet shadow & Red Panda tear-tracks
  T: '#5f230e', // Dark russet-brown tail stripes
  W: '#fffcf5', // Fluffy cream-white markings, cheeks, ear rims & muzzle
  M: '#e7d7c1', // Warm cream shadow on chin & notebook pages
  B: '#f2977e', // Warm coral blush & cat nose
  G: '#ffffff', // Glossy eye catchlight
  A: '#e29b4b', // Cozy Cat warm amber coat
  L: '#f6c77e', // Cozy Cat cream-gold highlight & book cover
  K: '#b26b25', // Cozy Cat tabby stripes & book spine
  F: '#e4782e', // Little Fox woodland orange coat
  E: '#f89f56', // Little Fox tangerine highlight
  Y: '#f6c445', // Warm journal yellow sparkles
  V: '#e05a47', // Cozy heart accent
  Z: '#9a8875', // Soft sleep 'zZ' pixels
};

export type Matrix = readonly string[];

const EMPTY_ROW = '................................';

function shiftMatrixUp(matrix: Matrix, rows = 1): string[] {
  const result = matrix.slice(rows);
  while (result.length < SPRITE_HEIGHT) {
    result.push(EMPTY_ROW);
  }
  return result;
}

function overlayMatrix(base: Matrix, overlay: Matrix): string[] {
  return base.map((baseRow, y) => {
    const ovRow = overlay[y] ?? EMPTY_ROW;
    let out = '';
    for (let x = 0; x < SPRITE_WIDTH; x++) {
      const ovChar = ovRow[x] ?? '.';
      out += ovChar !== '.' ? ovChar : baseRow[x] ?? '.';
    }
    return out;
  });
}

function patchRows(base: Matrix, patches: Record<number, string>): string[] {
  return base.map((row, y) => patches[y] ?? row);
}

const CELEBRATE_OVERLAY: Matrix = [
  '......................VV.VV.....',
  '....Y................VVVVVVV....',
  '...YYY...............VVVVVVV....',
  '....Y.................VVVVV.....',
  '.......................VVV......',
  '........................V.......',
  '................................',
  '................................',
  '............................Y...',
  '...........................YYY..',
  '............................Y...',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

const STUDY_BOOK_OVERLAY: Matrix = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..OOOOOOOOO.....................',
  '.OWWWWKWWWWO....................',
  '.OWMMWKWMMWO....................',
  '.OWWWWKWWWWO....................',
  '.OLLLLKLLLLOO...................',
  '..OOOOOOOOOO....................',
  '................................',
  '................................',
  '................................',
];

const SLEEP_ZZ_OVERLAY: Matrix = [
  '................................',
  '.........................ZZZZ...',
  '..........................ZZ....',
  '.........................Z......',
  '........................ZZZZ....',
  '.....................ZZZ........',
  '......................Z.........',
  '.....................ZZZ........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

const RED_PANDA_IDLE: Matrix = [
  '................................',
  '................................',
  '...OOOO.......OOOO..............',
  '..OWWWWO.OOOOOWWWWO.............',
  '..OWDDWOHHHHHHOWDDWO............',
  '..OWPDWRHHHHHHRWPDWO............',
  '..OOWWWRWWWRRWWWRWOO............',
  '..ORRRRRRRRRRRRRRRRO............',
  '..ORRGDRRRRRRGDRRRRO............',
  '..OWWSDDWWWWDDWSRRRO............',
  '..OWWSWWDDDDWWWSWWRO......OOOO..',
  '...OWSWWMMMMWWSWWWO......OHHHTO.',
  '....OSWSMMMMSWWSRO......OHHHTTO.',
  '.....OORRRRRRROO.......ORRRTTTO.',
  '......OHHRRRRDDPO.....ORRRHHHRO.',
  '.....OHHRRRRRDDDDO...OTTTRHHHRO.',
  '.....ORRRRRRDDDDDDO.OTTTTTRRRO..',
  '.....ODDDDRDDDDDDDOOTTTTTRRRO...',
  '.....ODDPDDDDPDDDDOOOTTRRROO....',
  '.....ODDDDDDDDDDDDO..OOOO.......',
  '.....ODPDO...ODPDO..............',
  '.....ODPDO...ODPDO..............',
  '.....OCDOO...OCDOO..............',
  '................................',
  '................................',
  '................................',
];

const RED_PANDA_IDLE_BLINK = patchRows(RED_PANDA_IDLE, {
  8: '..ORRRRRRRRRRRRRRRRO............',
  9: '..OWWSDDWWWWDWWSRRRO............',
});

const RED_PANDA_IDLE_WAG = patchRows(RED_PANDA_IDLE, {
  9: '..OWWSDDWWWWDDWSRRRO.......OOOO.',
  10: '..OWWSWWDDDDWWWSWWRO......OHHHTO',
  11: '...OWSWWMMMMWWSWWWO......OHHHTTO',
  12: '....OSWSMMMMSWWSRO......ORRRTTTO',
  13: '.....OORRRRRRROO.......ORRRHHHRO',
  14: '......OHHRRRRDDPO.....OTTTRHHHRO',
  15: '.....OHHRRRRRDDDDO..OTTTTTRRRO..',
  16: '.....ORRRRRRDDDDDDOOTTTTTRRRO...',
  17: '.....ODDDDRDDDDDDDOOOTTRRROO....',
  18: '.....ODDPDDDDPDDDDO..OOOO.......',
  19: '.....ODDDDDDDDDDDDO.............',
});

const RED_PANDA_CELEBRATE_BASE = shiftMatrixUp(
  patchRows(RED_PANDA_IDLE, {
    8: '..ORRDDORRRRODDORRRO............',
    9: '..OWWSRRWWWWRRWSRRRO............',
    10: '..OWWSWWDDDDWWWSWWRO......OOOO..',
  }),
  1
);

const RED_PANDA_WALK_1 = patchRows(RED_PANDA_IDLE, {
  10: '..OWWSWWDDDDWWWSWWRO.....OOOO...',
  11: '...OWSWWMMMMWWSWWWO.....OHHHTO..',
  12: '....OSWSMMMMSWWSRO.....OHHHTTO..',
  20: '....ODPDO.....ODPDO.............',
  21: '....ODPDO.....ODPDO.............',
  22: '....OCDOO.....OCDOO.............',
});

const RED_PANDA_WALK_2 = shiftMatrixUp(
  patchRows(RED_PANDA_IDLE, {
    10: '..OWWSWWDDDDWWWSWWRO.......OOOO.',
    11: '...OWSWWMMMMWWSWWWO.......OHHHTO',
    12: '....OSWSMMMMSWWSRO.......OHHHTTO',
    20: '.....ODPDO...ODPDO..............',
    21: '.....ODPDO...ODPDO..............',
    22: '.....OCDOO...OCDOO..............',
  }),
  1
);

const RED_PANDA_WALK_2_GROUNDED = patchRows(RED_PANDA_WALK_2, {
  22: '.....ODPDO.....OOO..............',
});

const RED_PANDA_WALK_3 = patchRows(RED_PANDA_IDLE, {
  20: '......ODPDO..ODPDO..............',
  21: '......ODPDO..ODPDO..............',
  22: '......OCDOO..OCDOO..............',
});

const RED_PANDA_WALK_4 = patchRows(RED_PANDA_WALK_2, {
  10: '..OWWSWWDDDDWWWSWWRO.....OOOO...',
  11: '...OWSWWMMMMWWSWWWO.....OHHHTO..',
  22: '......OOO.....ODPDO.............',
});

const RED_PANDA_SIT: Matrix = [
  '................................',
  '................................',
  '...OOOO.......OOOO..............',
  '..OWWWWO.OOOOOWWWWO.............',
  '..OWDDWOHHHHHHOWDDWO............',
  '..OWPDWRHHHHHHRWPDWO............',
  '..OOWWWRWWWRRWWWRWOO............',
  '..ORRRRRRRRRRRRRRRRO............',
  '..ORRGDRRRRRRGDRRRRO............',
  '..OWWSDDWWWWDDWSRRRO............',
  '..OWWSWWDDDDWWWSWWRO............',
  '...OWSWWMMMMWWSWWWO.............',
  '....OSWSMMMMSWWSRO..............',
  '.....OORRRRRRROO................',
  '.....OHHRRRDDDPO................',
  '....OHHRRRRDDDDDO...............',
  '....ORRRRRDDDDDDDO........OOOO..',
  '....ODDDDRDDDDDDDO.......OHHHTO.',
  '....ODPDDDDPDDDDDO......OTTTTRO.',
  '....ODDDDDDDDDDDDO.....ORRRHTTO.',
  '.....ODPDOODPDDDDO....OTTTRHROO.',
  '.....ODPDOODPDDDDOOO.ORRRTTRO...',
  '.....OCDOOOCDOOOOOOOOOTTTROO....',
  '................................',
  '................................',
  '................................',
];

const RED_PANDA_SIT_WAG = patchRows(RED_PANDA_SIT, {
  15: '....OHHRRRRDDDDDO........OOOO...',
  16: '....ORRRRRDDDDDDDO......OHHHTO..',
  17: '....ODDDDRDDDDDDDO.....OTTTTRO..',
  18: '....ODPDDDDPDDDDDO....ORRRHTTO..',
  19: '....ODDDDDDDDDDDDO...OTTTRHROO..',
  20: '.....ODPDOODPDDDDOOOORRRTTRO....',
  21: '.....ODPDOODPDDDDOOOOTTTROO.....',
  22: '.....OCDOOOCDOOOOOOO.OOOO.......',
});

const RED_PANDA_SLEEP_BASE: Matrix = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..OOOO.......OOOO...............',
  '.OWWWWO.OOOOOWWWWO..............',
  '.OWDDWOHHHHHHOWDDWO.............',
  '.OWPDWRHHHHHHRWPDWO..OOOOO......',
  '.OOWWWRWWWRRWWWRWOOHHHHHHRRO....',
  '.ORRRRRRRRRRRRRRRROHRRRRRTTTO...',
  '.ORRDDORRRRRRODDORRHRRRTTTHHRO..',
  '.OWWSWWWWWWWWWSWWRODDDDDRHHHTTO.',
  '.OWWSWWDDDDWWWSWWRODDDDDDRTTTRO.',
  '..OWSWWMMMMWWSWWROODPDDDPRRRRO..',
  '..OOWSMMMMMMSWWROODDDDDDDDOOO...',
  '...OOOOOOOOOOOOOOODDPDDPDDO.....',
  '.................ODDDDDDDDO.....',
  '.................ODCDODCDDO.....',
  '..................OC..OC.C......',
];

const COZY_CAT_IDLE: Matrix = [
  '................................',
  '................................',
  '...OO..........OO...............',
  '..OAAO........OAAO..............',
  '..OABO.OOOOOO.OBAO..............',
  '..OABOOAAKKAAOOBAO..............',
  '..OAAAAAAAAAAAAAAO..............',
  '..OAAALLAAAALLAAAO..............',
  '..OAAKAAAAAAAKAAAO......OOO.....',
  '..OAAGDAAAAAAGDAAO.....OALLO....',
  '..OBADDAWWBWADDABO.....OAAAO....',
  '...OAAAWWWWWWWAAO.......OAAO....',
  '....OOOWWWWWWWOO........OAKO....',
  '......OOWWWWWO.........OAAO.....',
  '......OAAWWWAAO........OAAO.....',
  '.....OAAAWWWAAAO......OAKO......',
  '.....OAKAAAAKAAAO....OAAO.......',
  '.....OAAAAAAAAKAAOOOOAAO........',
  '.....OAAAKAAAAAAAAAAAAO.........',
  '.....OAAAAOOAAAAOOAAAO..........',
  '.....OWWWO..OWWWOOWWO...........',
  '.....OWMWO..OWMWOWMWO...........',
  '......OOO....OOO..OO............',
  '................................',
  '................................',
  '................................',
];

const COZY_CAT_IDLE_BLINK = patchRows(COZY_CAT_IDLE, {
  9: '..OAAAAAAAAAAAAAAO......OOO.....',
  10: '..OBADDOWWBWODDABO.....OAAAO....',
});

const COZY_CAT_IDLE_WAG = patchRows(COZY_CAT_IDLE, {
  7: '..OAAALLAAAALLAAAO.......OOO....',
  8: '..OAAKAAAAAAAKAAAO......OALLO...',
  9: '..OAAGDAAAAAAGDAAO......OAAAO...',
  10: '..OBADDAWWBWADDABO.......OAAO...',
  11: '...OAAAWWWWWWWAAO........OAKO...',
  12: '....OOOWWWWWWWOO.........OAAO...',
  13: '......OOWWWWWO..........OAAO....',
  14: '......OAAWWWAAO........OAKO.....',
  15: '.....OAAAWWWAAAO......OAAO......',
});

const COZY_CAT_CELEBRATE_BASE = shiftMatrixUp(
  patchRows(COZY_CAT_IDLE, {
    9: '..OAADDOAAAAODDAAO......OOO.....',
    10: '..OBAAWAWWBWAAWABO.....OAAAO....',
  }),
  1
);

const COZY_CAT_WALK_1 = patchRows(COZY_CAT_IDLE, {
  20: '....OWWWO....OWWWOOWWO..........',
  21: '....OWMWO....OWMWOWMWO..........',
  22: '.....OOO......OOO..OO...........',
});

const COZY_CAT_WALK_2 = patchRows(shiftMatrixUp(COZY_CAT_IDLE, 1), {
  22: '.....OWWWO......OWWWO...........',
});

const COZY_CAT_WALK_3 = patchRows(COZY_CAT_IDLE, {
  20: '......OWWWO..OWWWOOWWO..........',
  21: '......OWMWO..OWMWOWMWO..........',
  22: '.......OOO....OOO..OO...........',
});

const COZY_CAT_WALK_4 = patchRows(shiftMatrixUp(COZY_CAT_IDLE, 1), {
  22: '......OWWWO....OWWWO............',
});

const COZY_CAT_SIT: Matrix = [
  '................................',
  '................................',
  '...OO..........OO...............',
  '..OAAO........OAAO..............',
  '..OABO.OOOOOO.OBAO..............',
  '..OABOOAAKKAAOOBAO..............',
  '..OAAAAAAAAAAAAAAO..............',
  '..OAAALLAAAALLAAAO..............',
  '..OAAKAAAAAAAKAAAO..............',
  '..OAAGDAAAAAAGDAAO..............',
  '..OBADDAWWBWADDABO..............',
  '...OAAAWWWWWWWAAO...............',
  '....OOOWWWWWWWOO................',
  '.....OOWWWWWWO..................',
  '.....OAAWWWWAAO.................',
  '....OAAAWWWWAAAO................',
  '....OAKAAWWAAKAAO........OOO....',
  '....OAAAAAAAAKAAO.......OALLO...',
  '....OAAAKAAAAAAAO......OAAAKO...',
  '....OAAAWWWOWWWOO.....OAAKO.....',
  '.....OAAWMWOWMWO.....OAAAO......',
  '.....OAAWMWOWMWOOOOOOAAOO.......',
  '......OO.OOOOOO.OOOOOOO.........',
  '................................',
  '................................',
  '................................',
];

const COZY_CAT_SIT_WAG = patchRows(COZY_CAT_SIT, {
  15: '....OAAAWWWWAAAO..........OOO...',
  16: '....OAKAAWWAAKAAO........OALLO..',
  17: '....OAAAAAAAAKAAO.......OAAAKO..',
  18: '....OAAAKAAAAAAAO......OAAKO....',
  19: '....OAAAWWWOWWWOO.....OAAAO.....',
  20: '.....OAAWMWOWMWO.....OAAOO......',
  21: '.....OAAWMWOWMWOOOOOOAAO........',
});

const COZY_CAT_SLEEP_BASE: Matrix = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..OO..........OO................',
  '.OAAO........OAAO...............',
  '.OABO.OOOOOO.OBAO...............',
  '.OABOOAAKKAAOOBAO..OOOOO........',
  '.OAAAAAAAAAAAAAAOOAAKKAAAO......',
  '.OAAKAAAAAAAKAAAOAAAAAAAAAO.....',
  '.OAADDOAAAAODDAAOAKAAAKAAKAO....',
  '.OAAAAAWWBWAAAAAOAAAAAAAAAAAO...',
  '..OAAAAWWWWAAAAOAAAKAAKAAAAO....',
  '..OOWWWWWWWWWWOOWWWOOAAAAOO.....',
  '...OOOOOOOOOOOOWMMWO.OOOO.......',
  '................OOO.............',
  '................................',
  '................................',
  '................................',
];

const FOX_IDLE: Matrix = [
  '................................',
  '................................',
  '..DDD..........DDD..............',
  '..DFDO........ODFD..............',
  '.ODWFO.OOOOOO.OFWDO.............',
  '.ODWFOOEEEEEEOOFWDO.............',
  '..OFFFFFFFFFFFFFFO..............',
  '..OFFFFEEFFEEFFFFO..............',
  '..OFFGDFFFFFFGDFFO......OOOO....',
  '..OWWDDWWDDWWDDWWO.....OWWWWO...',
  '...OWWWWWWWWWWWWO......OWWWFFO..',
  '....OOWWWWWWWWOO.......OFFFFO...',
  '.....OOWWWWWWO.........OFFFFO...',
  '......OFFWWWFFO.......OFFEFO....',
  '.....OFFFWWWFFFO......OFFFO.....',
  '.....OFFFFWFFFFFO....OFFFO......',
  '.....OFFFFFFFFFFFOOOOFFFFO......',
  '.....OFFFFFFFFFFFFFFFFFFO.......',
  '.....OFFFOOOFFFFOOOFFFFO........',
  '.....ODPDO..ODPDO..ODPDO........',
  '.....ODPDO..ODPDO..ODPDO........',
  '.....ODPDO..ODPDO..ODPDO........',
  '......OOO....OOO....OOO.........',
  '................................',
  '................................',
  '................................',
];

const FOX_IDLE_BLINK = patchRows(FOX_IDLE, {
  8: '..OFFFFFFFFFFFFFFO......OOOO....',
  9: '..OWWDDWWDDWWDDWWO.....OWWWWO...',
});

const FOX_IDLE_WAG = patchRows(FOX_IDLE, {
  7: '..OFFFFEEFFEEFFFFO.......OOOO...',
  8: '..OFFGDFFFFFFGDFFO......OWWWWO..',
  9: '..OWWDDWWDDWWDDWWO......OWWWFFO.',
  10: '...OWWWWWWWWWWWWO.......OFFFFO..',
  12: '.....OOWWWWWWO........OFFEFO....',
  13: '......OFFWWWFFO......OFFFO......',
  14: '.....OFFFWWWFFFO....OFFFO.......',
  15: '.....OFFFFWFFFFFO...OFFFO.......',
});

const FOX_CELEBRATE_BASE = shiftMatrixUp(
  patchRows(FOX_IDLE, {
    8: '..OFFDDOFFFFODDFFO......OOOO....',
    9: '..OWWFFWWDDWWFFWWO.....OWWWWO...',
  }),
  1
);

const FOX_WALK_1 = patchRows(FOX_IDLE, {
  20: '....ODPDO...ODPDO..ODPDO........',
  21: '....ODPDO...ODPDO..ODPDO........',
  22: '.....OOO.....OOO....OOO.........',
});

const FOX_WALK_2 = patchRows(shiftMatrixUp(FOX_IDLE, 1), {
  22: '.....ODPDO......ODPDO...........',
});

const FOX_WALK_3 = patchRows(FOX_IDLE, {
  20: '......ODPDO..ODPDO..ODPDO.......',
  21: '......ODPDO..ODPDO..ODPDO.......',
  22: '.......OOO....OOO....OOO........',
});

const FOX_WALK_4 = patchRows(shiftMatrixUp(FOX_IDLE, 1), {
  22: '......ODPDO....ODPDO............',
});

const FOX_SIT: Matrix = [
  '................................',
  '................................',
  '..DDD..........DDD..............',
  '..DFDO........ODFD..............',
  '.ODWFO.OOOOOO.OFWDO.............',
  '.ODWFOOEEEEEEOOFWDO.............',
  '..OFFFFFFFFFFFFFFO..............',
  '..OFFFFEEFFEEFFFFO..............',
  '..OFFGDFFFFFFGDFFO..............',
  '..OWWDDWWDDWWDDWWO..............',
  '...OWWWWWWWWWWWWO...............',
  '....OOWWWWWWWWOO................',
  '.....OOWWWWWWO..................',
  '.....OFFWWWWFFO.................',
  '....OFFFWWWWFFFO................',
  '....OFFFFWWFFFFFO........OOOO...',
  '....OFFFFFFFFFFFO.......OWWWWO..',
  '....OFFFFFFFFFFFO......OWWWFFFO.',
  '....OFFFFFFFFFFFO.....OFFFFFFFO.',
  '.....ODPDOODPDOOO....OFFFFEFOO..',
  '.....ODPDOODPDO.....OFFFFFOO....',
  '.....ODPDOODPDOOOOOOFFFFOO......',
  '......OOO..OOOOOOOOOOOO.........',
  '................................',
  '................................',
  '................................',
];

const FOX_SIT_WAG = patchRows(FOX_SIT, {
  14: '....OFFFWWWWFFFO..........OOOO..',
  15: '....OFFFFWWFFFFFO........OWWWWO.',
  16: '....OFFFFFFFFFFFO.......OWWWFFFO',
  17: '....OFFFFFFFFFFFO......OFFFFFFFO',
  18: '....OFFFFFFFFFFFO.....OFFFFEFOO.',
  19: '.....ODPDOODPDOOO....OFFFFFOO...',
  20: '.....ODPDOODPDO.....OFFFFOO.....',
});

const FOX_SLEEP_BASE: Matrix = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..DDD..........DDD..............',
  '..DFDO........ODFD..............',
  '.ODWFO.OOOOOO.OFWDO.............',
  '.ODWFOOEEEEEEOOFWDO..OOOOO......',
  '..OFFFFFFFFFFFFFFOOFFEEFFFO.....',
  '..OFFDDOFFFFODDFFOFFFFFFFFFO....',
  '..OWWWWWWWWWWWWWWOFFFFFFFFFFO...',
  '...OWWWWDDDDWWWWOFFFEFFFFFFWO...',
  '...OOWWWWWWWWWWOOFFFFFWWWWWWWO..',
  '....OOOOOOOOOOOOOODPDWWWWWWWOO..',
  '.................ODPDOOOOOOO....',
  '..................OOO...........',
  '................................',
  '................................',
  '................................',
];

const SPRITE_MATRIX_MAP: Record<CompanionSpecies, Record<CompanionPose, Matrix>> = {
  'red-panda': {
    idle: RED_PANDA_IDLE,
    'idle-wag': RED_PANDA_IDLE_WAG,
    'idle-blink': RED_PANDA_IDLE_BLINK,
    'walk-1': RED_PANDA_WALK_1,
    'walk-2': RED_PANDA_WALK_2_GROUNDED,
    'walk-3': RED_PANDA_WALK_3,
    'walk-4': RED_PANDA_WALK_4,
    sit: RED_PANDA_SIT,
    'sit-wag': RED_PANDA_SIT_WAG,
    sleep: overlayMatrix(RED_PANDA_SLEEP_BASE, SLEEP_ZZ_OVERLAY),
    study: overlayMatrix(RED_PANDA_SIT, STUDY_BOOK_OVERLAY),
    celebrate: overlayMatrix(RED_PANDA_CELEBRATE_BASE, CELEBRATE_OVERLAY),
  },
  'cozy-cat': {
    idle: COZY_CAT_IDLE,
    'idle-wag': COZY_CAT_IDLE_WAG,
    'idle-blink': COZY_CAT_IDLE_BLINK,
    'walk-1': COZY_CAT_WALK_1,
    'walk-2': COZY_CAT_WALK_2,
    'walk-3': COZY_CAT_WALK_3,
    'walk-4': COZY_CAT_WALK_4,
    sit: COZY_CAT_SIT,
    'sit-wag': COZY_CAT_SIT_WAG,
    sleep: overlayMatrix(COZY_CAT_SLEEP_BASE, SLEEP_ZZ_OVERLAY),
    study: overlayMatrix(COZY_CAT_SIT, STUDY_BOOK_OVERLAY),
    celebrate: overlayMatrix(COZY_CAT_CELEBRATE_BASE, CELEBRATE_OVERLAY),
  },
  fox: {
    idle: FOX_IDLE,
    'idle-wag': FOX_IDLE_WAG,
    'idle-blink': FOX_IDLE_BLINK,
    'walk-1': FOX_WALK_1,
    'walk-2': FOX_WALK_2,
    'walk-3': FOX_WALK_3,
    'walk-4': FOX_WALK_4,
    sit: FOX_SIT,
    'sit-wag': FOX_SIT_WAG,
    sleep: overlayMatrix(FOX_SLEEP_BASE, SLEEP_ZZ_OVERLAY),
    study: overlayMatrix(FOX_SIT, STUDY_BOOK_OVERLAY),
    celebrate: overlayMatrix(FOX_CELEBRATE_BASE, CELEBRATE_OVERLAY),
  },
};

/**
 * Returns the 32x26 ASCII pixel matrix for a companion species and pose.
 */
export function getSpriteMatrix(species: CompanionSpecies, pose: CompanionPose): Matrix {
  return SPRITE_MATRIX_MAP[species][pose];
}
