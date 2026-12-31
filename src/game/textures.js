import * as THREE from 'three';

function pixelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makePixelTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function drawSprite(ctx, grid, palette, scale = 1) {
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

function spriteToTexture(grid, palette, scale = 4) {
  const h = grid.length;
  const w = grid[0].length;
  const c = pixelCanvas(w * scale, h * scale);
  const ctx = c.getContext('2d');
  drawSprite(ctx, grid, palette, scale);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// --- CLASSIC NES 16x16 TILE TEXTURES ---

function createNesBrick(theme = 'overworld') {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  const palettes = {
    overworld: { fill: '#c84c0c', light: '#fc9838', dark: '#000000' },
    underground: { fill: '#2060a8', light: '#58b0f8', dark: '#081838' },
    sky: { fill: '#d89020', light: '#fcd860', dark: '#482400' },
    castle: { fill: '#7c7c7c', light: '#bcbcbc', dark: '#1c1c1c' }
  };
  const p = palettes[theme] || palettes.overworld;
  ctx.fillStyle = p.dark;
  ctx.fillRect(0, 0, 16, 16);

  // Brick rows
  const rects = [
    [0, 0, 7, 3],
    [8, 0, 7, 3],
    [0, 4, 3, 3],
    [4, 4, 7, 3],
    [12, 4, 4, 3],
    [0, 8, 7, 3],
    [8, 8, 7, 3],
    [0, 12, 3, 3],
    [4, 12, 7, 3],
    [12, 12, 4, 3]
  ];
  for (const [x, y, w, h] of rects) {
    ctx.fillStyle = p.fill;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = p.light;
    ctx.fillRect(x, y, w, 1);
  }
  return makePixelTexture(c);
}

function createNesGroundTile(theme = 'overworld') {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  const palettes = {
    overworld: { base: '#c84c0c', hi: '#fc9838', dark: '#000000' },
    underground: { base: '#2060a8', hi: '#58b0f8', dark: '#081838' },
    sky: { base: '#d89020', hi: '#fcd860', dark: '#482400' },
    castle: { base: '#6c6c6c', hi: '#b4b4b4', dark: '#181818' }
  };
  const p = palettes[theme] || palettes.overworld;

  ctx.fillStyle = p.dark;
  ctx.fillRect(0, 0, 16, 16);

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 1, 9, 9);
  ctx.fillRect(10, 1, 5, 5);
  ctx.fillRect(10, 7, 5, 8);
  ctx.fillRect(0, 11, 9, 4);

  // Classic NES highlights
  ctx.fillStyle = p.hi;
  ctx.fillRect(1, 1, 7, 1);
  ctx.fillRect(1, 2, 1, 6);
  ctx.fillRect(11, 1, 3, 1);
  ctx.fillRect(11, 7, 3, 1);
  ctx.fillRect(1, 11, 7, 1);

  return makePixelTexture(c);
}

function createNesQuestionTile() {
  const grid = [
    'KKKKKKKKKKKKKKKK',
    'KYYYYYYYYYYYYYYK',
    'KYYKYYYYYYYYKYYK',
    'KYYYYBBBBBBYYYYK',
    'KYYYBWWWWWWBYYYK',
    'KYYYBWWBBWWBYYYK',
    'KYYYYYYBBWWBYYYK',
    'KYYYYYBBWWBYYYYK',
    'KYYYYYBWWBYYYYYK',
    'KYYYYYBBBBYYYYYK',
    'KYYYYYYYYYYYYYYK',
    'KYYYYYBBBBYYYYYK',
    'KYYYYYBWWBYYYYYK',
    'KYYKYYBBBBYYKYYK',
    'KYYYYYYYYYYYYYYK',
    'KKKKKKKKKKKKKKKK'
  ];
  const palette = {
    K: '#000000',
    Y: '#fc9838',
    B: '#883400',
    W: '#fff4c8'
  };
  const c = pixelCanvas(16, 16);
  drawSprite(c.getContext('2d'), grid, palette, 1);
  return makePixelTexture(c);
}

function createNesUsedTile() {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#9c5a2c';
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillStyle = '#c88048';
  ctx.fillRect(1, 1, 14, 1);
  ctx.fillRect(1, 1, 1, 14);
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 2, 1, 1);
  ctx.fillRect(13, 2, 1, 1);
  ctx.fillRect(2, 13, 1, 1);
  ctx.fillRect(13, 13, 1, 1);
  return makePixelTexture(c);
}

function createNesSolidTile() {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#c84c0c';
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillStyle = '#fc9838';
  ctx.fillRect(1, 1, 13, 2);
  ctx.fillRect(1, 1, 2, 13);
  ctx.fillStyle = '#702400';
  ctx.fillRect(3, 3, 10, 10);
  ctx.fillStyle = '#c84c0c';
  ctx.fillRect(4, 4, 8, 8);
  return makePixelTexture(c);
}

function createNesPipeBody() {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#00a800';
  ctx.fillRect(1, 0, 14, 16);
  ctx.fillStyle = '#80d010';
  ctx.fillRect(2, 0, 3, 16);
  ctx.fillRect(6, 0, 1, 16);
  ctx.fillStyle = '#005800';
  ctx.fillRect(11, 0, 3, 16);
  return makePixelTexture(c);
}

function createNesPipeCap() {
  const c = pixelCanvas(18, 10);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 18, 10);
  ctx.fillStyle = '#00a800';
  ctx.fillRect(1, 1, 16, 8);
  ctx.fillStyle = '#80d010';
  ctx.fillRect(2, 1, 4, 8);
  ctx.fillRect(7, 1, 1, 8);
  ctx.fillStyle = '#005800';
  ctx.fillRect(13, 1, 3, 8);
  return makePixelTexture(c);
}

// --- CLASSIC 2D PIXEL-ART CHARACTER SPRITES ---

const MARIO_PALETTE = {
  R: '#e52521', // red hat/shirt
  B: '#6b4c11', // brown hair/boots
  S: '#fcbd80', // skin
  O: '#1e56d9', // blue overalls
  Y: '#fcd828'  // buttons
};

const MARIO_IDLE = [
  '....RRRRR.......',
  '...RRRRRRRRR....',
  '...BBBSSBS......',
  '..BSBSSSBSSS....',
  '..BSBBSSSBSSS...',
  '..BBSSSSBBBB....',
  '....SSSSSSS.....',
  '...RROORRR......',
  '..RRROORRORR....',
  '.RRRROOOORRRR...',
  '.SSR.OYYO.RSS...',
  '.SSS.OOOO.SSS...',
  '.SS..OOOO..SS...',
  '....OOO.OOO.....',
  '...BBB...BBB....',
  '..BBBB...BBBB...'
];

const MARIO_WALK1 = [
  '....RRRRR.......',
  '...RRRRRRRRR....',
  '...BBBSSBS......',
  '..BSBSSSBSSS....',
  '..BSBBSSSBSSS...',
  '..BBSSSSBBBB....',
  '....SSSSSSS.....',
  '...RROORR.......',
  '..RRROORRRSS....',
  '..RRROOOORSS....',
  '...SSOOYOO......',
  '...SOOOOOO......',
  '...OOOOOOO......',
  '..OOO...OOO.....',
  '.BBBB...BBBB....',
  '..BBB....BBB....'
];

const MARIO_WALK2 = [
  '....RRRRR.......',
  '...RRRRRRRRR....',
  '...BBBSSBS......',
  '..BSBSSSBSSS....',
  '..BSBBSSSBSSS...',
  '..BBSSSSBBBB....',
  '....SSSSSSS.....',
  '...RROORRR......',
  '..RRROOORRR.....',
  '..RROOOORRR.....',
  '..SS.OYYO.SS....',
  '..SS.OOOO.SS....',
  '.....OOOOO......',
  '....OOO.OOO.....',
  '....BBB..BBB....',
  '...BBBB..BBBB...'
];

const MARIO_JUMP = [
  '.............SSS',
  '....RRRRR...RRSS',
  '...RRRRRRRRRRR..',
  '...BBBSSBSRRR...',
  '..BSBSSSBSSSR...',
  '..BSBBSSSBSS....',
  '..BBSSSSBBBB....',
  '....SSSSSSSO....',
  '.SSRROOOROOO....',
  '.SSRRROOOYYO....',
  '..SRROOOOOOO....',
  '....OOOOOOO.BBB.',
  '...OOO..OOOBBBB.',
  '..BBB...OOOBBBB.',
  '.BBBB....BB.....',
  '..BBB...........'
];

const GOOMBA_PALETTE = {
  B: '#9c4a14',
  L: '#f8d8b0',
  K: '#000000'
};

const GOOMBA_1 = [
  '......BBBB......',
  '.....BBBBBB.....',
  '....BBBBBBBB....',
  '...BBBBBBBBBB...',
  '..BBKBBBBBBKBB..',
  '.BBBKLLBBLLKBBB.',
  '.BBBBKBBBBKBBBB.',
  'BBBBBBBBBBBBBBBB',
  'BBBBLLLLLLLLBBBB',
  '.BBLLLLLLLLLLBB.',
  '....LLLLLLLL....',
  '...KLLLLLLLLK...',
  '..KKKKLLLLKKKK..',
  '.KKKKKK..KKKKKK.',
  '.KKKKKK..KKKKKK.',
  '..KKKK....KKKK..'
];

const GOOMBA_2 = [
  '......BBBB......',
  '.....BBBBBB.....',
  '....BBBBBBBB....',
  '...BBBBBBBBBB...',
  '..BBKBBBBBBKBB..',
  '.BBBKLLBBLLKBBB.',
  '.BBBBKBBBBKBBBB.',
  'BBBBBBBBBBBBBBBB',
  'BBBBLLLLLLLLBBBB',
  '.BBLLLLLLLLLLBB.',
  '....LLLLLLLL....',
  '....LLLLLLLL....',
  '...KKKLLLLKKK...',
  '..KKKKK..KKKKK..',
  '..KKKKK..KKKKK..',
  '...KKK....KKK...'
];

const GOOMBA_SQUISH = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....BBBBBB.....',
  '...BBBBBBBBBB...',
  '.BBBKLLBBLLKBBB.',
  'BBBBKBBBBBBKBBBB',
  'BBBBLLLLLLLLBBBB',
  '.KKKLLLLLLLLKKK.',
  'KKKKKK....KKKKKK',
  '................'
];

const KOOPA_PALETTE = {
  G: '#00a800',
  L: '#80d010',
  Y: '#fcd878',
  W: '#ffffff',
  K: '#000000'
};

const KOOPA_1 = [
  '..........YYY...',
  '.........YYWY...',
  '.........YYKY...',
  '.........YYYYY..',
  '..........YYYY..',
  '....GGGG..YY....',
  '..GGLLLLGGYY....',
  '.GGLLLLLLGGY....',
  '.GLLGGGGLLGG....',
  'GGLLGLLGLLGG....',
  'GGGGGGGGGGGG....',
  '.YYYYYYYYYY.....',
  '.YYY....YYY.....',
  '..YY.....YYY....',
  '.YYY.....YYYY...',
  '.KKKK....KKKK...'
];

const KOOPA_SHELL = [
  '................',
  '................',
  '................',
  '................',
  '.....GGGGGG.....',
  '...GGLLLLLLGG...',
  '..GGLLLLLLLLGG..',
  '.GGLLGGGGGGLLGG.',
  '.GLLGGLLLLGGLLG.',
  '.GGGGGGGGGGGGGG.',
  '..KGGGGGGGGGGK..',
  '..YYYYYYYYYYYY..',
  '...YYYYYYYYYY...',
  '....KKKKKKKK....',
  '................',
  '................'
];

const MUSHROOM_GRID = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRRWWWRRRRK..',
  '.KRRRWWWWWRRRRK.',
  '.KRWRRWWWRRRWRK.',
  'KRRRRRRRRRRRRRRK',
  'KRWWRRRRRRRRWWRK',
  'KWWWRRRRRRRRWWWK',
  'KRRRRRRRRRRRRRRK',
  '.KKKKKKKKKKKKKK.',
  '...KSSSKKSSSK...',
  '...KSSSSSSSSK...',
  '...KSSSSSSSSK...',
  '...KSSSSSSSSK...',
  '....KKKKKKKK....',
  '................'
];

const MUSHROOM_PALETTE = {
  K: '#000000',
  R: '#e52521',
  W: '#ffffff',
  S: '#fcbd80'
};

// Stage-5 boss ("Inferno King"): horned, spiked shell, big jaw
const BOSS_GRID = [
  '..K..........K..',
  '.KGK........KGK.',
  '.KGGKKKKKKKKGGK.',
  '..KGGGGGGGGGGK..',
  '.KGGGGGGGGGGGGK.',
  '.KGWKGGRRGKWKGK.',
  '.KGKKGGRRGKKGKK.',
  '.KGGGGGGGGGGGGK.',
  '..KKSSSSSSSSKK..',
  '.KGGGSSSSSSGGGK.',
  'KGGGGKSSSSKGGGGK',
  'KGGGGGKKKKGGGGGK',
  '.KGGGGGGGGGGGGK.',
  '..KGGK.KK.KGGK..',
  '..KGGK....KGGK..',
  '..KKKK....KKKK..'
];
const BOSS_PALETTE = { K: '#000000', G: '#15803d', S: '#fef08a', W: '#ffffff', R: '#dc2626' };

// Piranha plant (lives inside a pipe, drawn behind the pipe)
const PIRANHA_GRID = [
  '................',
  '....KKKKKKKK....',
  '...KRRRRRRRRK...',
  '..KRRWWRRWWRRK..',
  '..KRRWRRRRWRRK..',
  '..KRRRRRRRRRRK..',
  '..KKKKKKKKKKKK..',
  '..KWWWWWWWWWWK..',
  '...KRRRRRRRRK...',
  '....KKGGGGKK....',
  '......KGGK......',
  '.....KGGGGK.....',
  '.....KGWGGK.....',
  '.....KGGGGK.....',
  '.....KGWGGK.....',
  '.....KKKKKK.....'
];
const PIRANHA_PALETTE = { K: '#000000', R: '#e52521', W: '#ffffff', G: '#16a34a' };

// 1-Up mushroom (green palette reuse of the mushroom shape)
const ONEUP_PALETTE = { K: '#000000', R: '#22c55e', W: '#ffffff', S: '#fcbd80' };

const COIN_GRID = [
  '....KKKK....',
  '..KKYYYYKK..',
  '.KYWYYYYWYK.',
  '.KYWYYBYYYK.',
  'KYWYYBBYYYYK',
  'KYWYYBBYYYYK',
  'KYWYYBBYYYYK',
  'KYWYYBBYYYYK',
  '.KYWYYBYYYK.',
  '.KYWYYYYWYK.',
  '..KKYYYYKK..',
  '....KKKK....'
];

const COIN_PALETTE = {
  K: '#000000',
  Y: '#fcd828',
  W: '#fff8c4',
  B: '#c87000'
};

const STAR_GRID = [
  '.......KK.......',
  '......KYYK......',
  '......KYYK......',
  '.....KYWYYK.....',
  '.KKKKYWYYYYKKKK.',
  'KYYYYWYYYYYYYYYK',
  '.KYYYYKYKYYYYYK.',
  '..KYYYKYKYYYYK..',
  '...KYYYYYYYYK...',
  '...KYYYYYYYYK...',
  '..KYYYYKKYYYYK..',
  '..KYYYK..KYYYK..',
  '.KYYYK....KYYYK.',
  '.KKKK......KKKK.'
];

const STAR_PALETTE = {
  K: '#000000',
  Y: '#ffe030',
  W: '#ffffff'
};

// --- CRACKABLE MYSTERY EGG (3-hit stages) ---
const EGG_PALETTE = {
  K: '#000000',
  W: '#fffdf2',
  S: '#d8e8f8',
  G: '#22c55e',
  Y: '#facc15',
  C: '#4a3728'
};

const EGG_0 = [
  '......KKKK......',
  '....KKWWWWKK....',
  '...KWWGGGGWWK...',
  '..KWGGGGGGGGWK..',
  '..KWGGGGGGGGWK..',
  '.KWWWGGGGGGWWWK.',
  '.KWWWWWWWWWWWWK.',
  '.KWWYYWWWWYYWWK.',
  '.KWWYYWWWWYYWWK.',
  '.KWWWWWWWWWWWWK.',
  '.KSWWWWWWWWWWWK.',
  '..KSSWWWWWWWSK..',
  '..KSSWWGGWWSSK..',
  '...KSSSGGSSSK...',
  '....KKKKKKKK....',
  '................'
];

const EGG_1 = [
  '......KKKK......',
  '....KKWWWWKK....',
  '...KWWGGGGWWK...',
  '..KWGGGGGGGGWK..',
  '..KWGGGGKCGGWK..',
  '.KWWWGGKCGGWWWK.',
  '.KWWWWKCKWWWWWK.',
  '.KWWYYWCWWYYWWK.',
  '.KWWYYWWWWYYWWK.',
  '.KWWWWWWWWWWWWK.',
  '.KSWWWWWWWWWWWK.',
  '..KSSWWWWWWWSK..',
  '..KSSWWGGWWSSK..',
  '...KSSSGGSSSK...',
  '....KKKKKKKK....',
  '................'
];

const EGG_2 = [
  '......KKKK......',
  '....KKWWWWKK....',
  '...KWWGGKCWWK...',
  '..KWGGGKCGGGWK..',
  '..KWGGKCCCKGWK..',
  '.KWWWKCKWWKCKWK.',
  '.KWWKCWKWKWWCWK.',
  '.KWWYCKWWKCYYWK.',
  '.KWWYYWCKWWYWWK.',
  '.KWWWWKCKWWWWWK.',
  '.KSWWKCWKCWWWWK.',
  '..KSSWWKCKWWSK..',
  '..KSSWWGGWWSSK..',
  '...KSSSGGSSSK...',
  '....KKKKKKKK....',
  '................'
];

// Throwable Bullet Mushroom projectile
const BULLET_GRID = [
  '....KKKKKK......',
  '..KKRRRRRRKK....',
  '.KRRRWWWRRRRK...',
  '.KRRWWWWWRRKKK..',
  'KRRWWWRRRRWKKYK.',
  'KRRRRRRRRRRWKKYK',
  'KRRRRRRRRRRWKKYK',
  '.KRRWWWRRRRKKK..',
  '.KRRRWWWRRRRK...',
  '..KKRRRRRRKK....',
  '....KKKKKK......',
  '................'
];

const BULLET_PALETTE = {
  K: '#000000',
  R: '#ef4444',
  W: '#ffffff',
  Y: '#facc15'
};

// --- NEW ENEMY SPRITES (bug, bird, bee, spider, hedgehog/Erinaceidae) ---
const BUG_GRID = [
  '................',
  '................',
  '....KK....KK....',
  '...KGGGGGGGGK...',
  '..KGGLLGGLLGGK..',
  '.KGGLLLLLLLLGGK.',
  '.KGGGGGGGGGGGGK.',
  'KGGWKKGGGGKKWGGK',
  'KGGGGGGGGGGGGGGK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
  '..K..K..K..K..K.',
  '.K...K..K..K...K',
  '................',
  '................',
  '................'
];
const BUG_PALETTE = { K: '#000000', G: '#7e22ce', L: '#c084fc', D: '#3b0764', W: '#ffffff' };

const BIRD_GRID = [
  '................',
  '....KK..........',
  '...KBBK...KKK...',
  '..KBBBBK.KLLLK..',
  '.KBBBBBBKLLLLLK.',
  '.KBBWKKBBKLLLK..',
  'YKKBBBBBBBKKK...',
  'YYKBBBBBBBBK....',
  '.KBBBBBBBBK.....',
  '..KKKKKKKK......',
  '...K...K........',
  '..KK..KK........',
  '................',
  '................',
  '................',
  '................'
];
const BIRD_PALETTE = { K: '#000000', B: '#0284c7', L: '#7dd3fc', W: '#ffffff', Y: '#facc15' };

const BEE_GRID = [
  '................',
  '....KKK..KKK....',
  '...KWWWK.KWWK...',
  '...KWWWWWWWK....',
  '....KKKKKKKK....',
  '..KKYYKKYYKKK...',
  '.KYYYYKKYYYYYK..',
  'KYYWKKYYYYKKYYK.',
  'KYYYYYKKYYYYYYYK',
  '.KYYYYKKYYYYYK..',
  '..KKKKKKKKKKKK..',
  '...K..K..K..K...',
  '................',
  '................',
  '................',
  '................'
];
const BEE_PALETTE = { K: '#000000', Y: '#facc15', W: '#e0f2fe' };

const SPIDER_GRID = [
  '................',
  '.K............K.',
  '..K..KKKKKK..K..',
  '...KKDDDDDDKK...',
  '..KDDDDDDDDDDK..',
  '.KDDDRKDDKRDDSK.',
  'K.KDDDDDDDDDDK.K',
  'K..KDDDDDDDDK..K',
  '.K..KKKKKKKK..K.',
  '..K.K.K..K.K.K..',
  '.K.K..K..K..K.K.',
  'K..K........K..K',
  '................',
  '................',
  '................',
  '................'
];
const SPIDER_PALETTE = { K: '#000000', D: '#1f2937', R: '#ef4444', S: '#4b5563' };

// Erinaceidae (Spiky Hedgehog)
const HEDGEHOG_GRID = [
  '................',
  '...K..K..K..K...',
  '..KDKDKDKDKDK...',
  '.KDDDDDDDDDDDDK.',
  'KDDDDLLLLDDDDDDK',
  'KDDLLLLLLLLDDDDK',
  '.KLLKWLLLLDDDDK.',
  '.KLLLLLLLLDDDK..',
  '..KSSSSSSSDDK...',
  '..KSSSSSSSSK....',
  '...KKK..KKK.....',
  '..BBBB..BBBB....',
  '................',
  '................',
  '................',
  '................'
];
const HEDGEHOG_PALETTE = { K: '#000000', D: '#57534e', L: '#a8a29e', S: '#fde68a', W: '#ffffff', B: '#451a03' };

// Green lizard — quick ground skitterer (faces right, flipped by the engine)
const LIZARD_GRID = [
  '................',
  '...........KKK..',
  '..........KGGGK.',
  '.........KGKWGK.',
  '.........KGGGGK.',
  '..KKK....KGGGK..',
  '.KGGGKKKKGGGGK..',
  'KGGGGGGGGGGGGK..',
  '.KGGLLLLLLGGK...',
  '..KKGK..KGKK....',
  '....KK...KK.....',
  '................',
  '................',
  '................',
  '................',
  '................'
];
const LIZARD_PALETTE = { K: '#000000', G: '#16a34a', L: '#86efac', W: '#ffffff' };

// Coiled snake with a flicking tongue
const SNAKE_GRID = [
  '................',
  '................',
  '.......KKKK.....',
  '......KGGGGK....',
  '.....KGKWKGGK...',
  '.....KGGGGGGKRR.',
  '......KGGGGK.R..',
  '....KKKGGKKK....',
  '...KGGGGGGGGK...',
  '..KGLLGGGGLLGK..',
  '..KGGKKKKKKGGK..',
  '..KGGGGGGGGGGK..',
  '...KKKKKKKKKK...',
  '................',
  '................',
  '................'
];
const SNAKE_PALETTE = { K: '#000000', G: '#65a30d', L: '#bef264', W: '#ffffff', R: '#ef4444' };

// City pigeon — fast swooping flyer
const PIGEON_GRID = [
  '................',
  '......KKK.......',
  '.....KPPPK......',
  '....KPWKKPK.....',
  '....KPPPPPK..KK.',
  '...KKPPPPPPKKPK.',
  '..KPPPWWWWPPPPK.',
  '..KPPWWWWWWPPK..',
  '...KPPWWWWPPK...',
  '....KKPPPPKK....',
  '......KKKK......',
  '.......RR.......',
  '......R..R......',
  '................',
  '................',
  '................'
];
const PIGEON_PALETTE = { K: '#000000', P: '#64748b', W: '#cbd5e1', R: '#f472b6' };

// Pouncing cat — hops along the ground
const CAT_GRID = [
  '................',
  '..........K..K..',
  '.........KOKKOK.',
  '.........KOOOOOK',
  '.........KOWKOK.',
  '.........KKOOOK.',
  '..KK.....KOOOOK.',
  '.KOO....KOOOOOK.',
  'KOOOOOOOOOOOOOK.',
  '.KOOOOOOOOOOOK..',
  '..KKOK..KOOK....',
  '....KK...KK.....',
  '................',
  '................',
  '................',
  '................'
];
const CAT_PALETTE = { K: '#000000', O: '#f97316', W: '#ffffff' };

// Winter snowman pickup (hat, carrot nose, coal buttons)
const SNOWMAN_GRID = [
  '................',
  '.....KKKKK......',
  '....KKKKKKK.....',
  '.....KWWWK......',
  '....KWWWWWK.....',
  '....KWKWKWK.....',
  '....KWRRWWK.....',
  '.....KWWWK......',
  '....KWWWWWK.....',
  '...KWWWWWWWK....',
  '...KWWKWWKWK....',
  '...KWWWWWWWK....',
  '..KWWWWWWWWWK...',
  '..KWWBWWBWWWK...',
  '...KKKKKKKKK....',
  '................'
];
const SNOWMAN_PALETTE = { K: '#0f172a', W: '#f8fafc', R: '#f97316', B: '#1d4ed8' };


// Magic mushroom: same silhouette as the classic power-up, recoloured arcane
const MAGIC_MUSHROOM_GRID = MUSHROOM_GRID;
const MAGIC_PALETTE = { K: '#000000', R: '#7c3aed', W: '#fde047', S: '#e9d5ff' };


// Treasure Chest (closed / open)
const CHEST_CLOSED = [
  '................',
  '..KKKKKKKKKKKK..',
  '.KBBBBBBBBBBBBK.',
  'KBBYYYYYYYYYYBBK',
  'KBBBBBBBBBBBBBBK',
  'KYYYYYYYYYYYYYYK',
  'KBBBBBBYYBBBBBBK',
  'KBBBBBBKKBBBBBBK',
  'KBBBBBBYYBBBBBBK',
  'KBBBBBBBBBBBBBBK',
  'KBBYYYYYYYYYYBBK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
  '................',
  '................',
  '................'
];

const CHEST_OPEN = [
  '..KKKKKKKKKKKK..',
  '.KDDDDDDDDDDDDK.',
  '.KYYYYYYYYYYYYK.',
  '..KKKKKKKKKKKK..',
  'KBBWWYYYYYYWWBBK',
  'KYYWWYYYYYYWWYYK',
  'KBBBBBBBBBBBBBBK',
  'KBBBBBBYYBBBBBBK',
  'KBBBBBBKKBBBBBBK',
  'KBBBBBBYYBBBBBBK',
  'KBBYYYYYYYYYYBBK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
  '................',
  '................',
  '................'
];
const CHEST_PALETTE = { K: '#000000', B: '#b45309', D: '#78350f', Y: '#facc15', W: '#fef9c3' };

// Volcano Fire Bullet
const VOLCANO_SHOT = [
  '......YYYY......',
  '.....YWWWWY.....',
  '....YWWYYWWY....',
  '...YOOWWWWOOY...',
  '...OOROOOOORO...',
  '..ORRRRYYRRRRO..',
  '..ORRRRRRRRRRO..',
  '..ORRRRRRRRRRO..',
  '...ORRRRRRRRO...',
  '....ORRRRRRO....',
  '.....OORROO.....',
  '......RRRR......',
  '.......RR.......',
  '................',
  '................',
  '................'
];
const VOLCANO_PALETTE = { W: '#ffffff', Y: '#fef08a', O: '#f97316', R: '#dc2626' };

// Pixel-art Tree & Flower decorations for lands
const TREE_GRID = [
  '......GGGGGG......',
  '....GGLLLLLLGG....',
  '...GLLGGGGGGLLG...',
  '..GLLGGGGGGGGLLG..',
  '..GGGGLLLLLLGGGG..',
  '.GGGLLLLLLLLLLGGG.',
  '.GGGGGGGGGGGGGGGG.',
  '..GGGDDDDDDDDGGG..',
  '....DDDDDDDDDD....',
  '......BBBBBB......',
  '......BBBBBB......',
  '......BBBBBB......',
  '......BBBBBB......',
  '......BBBBBB......',
  '.....BBBBBBBB.....',
  '.....BBBBBBBB.....'
];
const TREE_PALETTE = { G: '#16a34a', L: '#4ade80', D: '#166534', B: '#78350f' };

const SNOW_TREE_PALETTE = { G: '#0284c7', L: '#e0f2fe', D: '#0c4a6e', B: '#78350f' };

const AUTUMN_TREE_PALETTE = { G: '#ea580c', L: '#facc15', D: '#9a3412', B: '#57280a' };

const SPRING_TREE_PALETTE = { G: '#f472b6', L: '#fbcfe8', D: '#be185d', B: '#78350f' };

// Cozy Pixel-Art Fireplace / Campfire
const FIREPLACE_1 = [
  '................',
  '.......Y........',
  '......YYY.......',
  '.....YOYYO......',
  '....YOOWOOY.....',
  '....OROWORO.....',
  '...OOROWOROO....',
  '...ORRRORORO....',
  '....OORRRRO.....',
  '..BBBBBBBBBBBB..',
  '.BDDDDDDDDDDDDB.',
  '..BBBBBBBBBBBB..',
  '.SSKKKSSSSKKKSS.',
  'SSSKKKSSSSKKKSSS',
  'SSSSSSSSSSSSSSSS',
  '................'
];

const FIREPLACE_2 = [
  '................',
  '........Y.......',
  '......OYY.......',
  '.....YYOYO......',
  '....YOOWWYO.....',
  '....OROWORO.....',
  '...ORROOORRO....',
  '...ORRRORORO....',
  '....OORRRRO.....',
  '..BBBBBBBBBBBB..',
  '.BDDDDDDDDDDDDB.',
  '..BBBBBBBBBBBB..',
  '.SSKKKSSSSKKKSS.',
  'SSSKKKSSSSKKKSSS',
  'SSSSSSSSSSSSSSSS',
  '................'
];
const FIREPLACE_PALETTE = { Y: '#fef08a', O: '#f97316', R: '#dc2626', W: '#ffffff', B: '#78350f', D: '#451a03', S: '#64748b', K: '#334155' };

const FLOWER_RED = [
  '................',
  '................',
  '................',
  '.....RR..RR.....',
  '....RRRRRRRR....',
  '....RRYYYYRR....',
  '.....RRRRRR.....',
  '.......GG.......',
  '.......GG.......',
  '.....GGGGGG.....',
  '....GGG..GGG....',
  '.......GG.......',
  '.......GG.......',
  '.......GG.......',
  '.......GG.......',
  '................'
];
const FLOWER_PALETTE = { R: '#ef4444', Y: '#facc15', G: '#22c55e' };

const FLOWER_BLUE_PALETTE = { R: '#f472b6', Y: '#fef08a', G: '#22c55e' };

// --- NEW HAZARD / WEATHER SPRITES ---

// Jumpable Cactus hazard
const CACTUS_GRID = [
  '................',
  '.......KK.......',
  '......KPPK......',
  '.....KKGGKK.....',
  '.......GG.......',
  '..KK...GG...KK..',
  '.KGGK..GG..KGGK.',
  '.KGGK..GG..KGGK.',
  '..KGGKKGGKKGGK..',
  '...KGGGGGGGGK...',
  '....KGGDDGGK....',
  '.....KGGGGK.....',
  '.....KGGGGK.....',
  '.....KGGGGK.....',
  '.....KGGGGK.....',
  '.....KKKKKK.....'
];
const CACTUS_PALETTE = { K: '#08331f', G: '#22c55e', D: '#15803d', P: '#f472b6' };

// Autumn leaf (white so a per-leaf material colour can tint it warm)
const LEAF_GRID = [
  '...WW...',
  '..WWWW..',
  '.WWWWWW.',
  'WWWWWWDW',
  '.WWWWWW.',
  '..WWWD..',
  '...WW...',
  '...D....'
];
const LEAF_PALETTE = { W: '#ffffff', D: '#b6b6b6' };

// Rotating saw blade hazard (procedurally drawn for crisp circular teeth)
function createSawBladeTexture() {
  const size = 64;
  const c = pixelCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const teeth = 10;
  const outer = 30;
  const inner = 20;

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.55) / teeth) * Math.PI * 2;
    const tip = ((i + 0.78) / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * inner, cy + Math.sin(a0) * inner);
    ctx.lineTo(cx + Math.cos(tip) * outer, cy + Math.sin(tip) * outer);
    ctx.lineTo(cx + Math.cos(a1) * inner, cy + Math.sin(a1) * inner);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, inner - 1, 0, Math.PI * 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, inner - 7, 0, Math.PI * 2);
  ctx.fillStyle = '#94a3b8';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7f1d1d';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// Tileable animated water surface band (transparent background, light crests)
function createWaterTileTexture() {
  const c = pixelCanvas(32, 8);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 32, 8);
  ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
  ctx.fillRect(0, 2, 32, 6);
  ctx.fillStyle = '#e0f2fe';
  for (let x = 0; x < 32; x++) {
    const wave = Math.sin(x * 0.52) + Math.sin(x * 0.27 + 1.2);
    if (wave > 0.85) ctx.fillRect(x, 0, 1, 2);
    if (wave > 1.25) ctx.fillRect(x, 1, 1, 2);
  }
  ctx.fillStyle = 'rgba(191, 219, 254, 0.75)';
  for (let x = 0; x < 32; x++) {
    if ((x * 7) % 11 < 3) ctx.fillRect(x, 4, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// Expanding ripple ring (water surfaces + rain puddles)
function createRippleTexture() {
  const c = pixelCanvas(48, 24);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 48, 24);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(24, 12, 20, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(24, 12, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// Pixel-art moon for night levels
function createMoonTexture() {
  const size = 32;
  const c = pixelCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const px = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(16, 16, 15.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(16, 16, 11, 0, Math.PI * 2);
  ctx.fill();
  px(11, 11, 4, 4, '#e7e0a8');
  px(19, 14, 3, 3, '#e7e0a8');
  px(14, 20, 5, 3, '#e7e0a8');
  px(21, 9, 2, 2, '#e7e0a8');
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#fffdf0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(16, 16, 9.5, Math.PI * 1.05, Math.PI * 1.7);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vertical art bounds of a sprite grid, as fractions of the sprite height.
 * Used so ground enemies / items sit flush on the terrain instead of floating.
 */
function spriteVerticalBounds(grid) {
  let top = -1;
  let bottom = -1;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i].replace(/\./g, '').length > 0) {
      if (top < 0) top = i;
      bottom = i;
    }
  }
  const rows = grid.length;
  if (bottom < 0) return { padBottom: 0, artHeight: 1 };
  return {
    padBottom: (rows - 1 - bottom) / rows,
    artHeight: (bottom - top + 1) / rows
  };
}

/** Deep purple → gold vault backdrop for the secret bonus room. */
export function createBonusBackdropTexture() {
  const c = pixelCanvas(8, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#1e1b4b');
  g.addColorStop(0.38, '#5b21b6');
  g.addColorStop(0.7, '#b45309');
  g.addColorStop(0.88, '#f59e0b');
  g.addColorStop(1, '#fbbf24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Smooth (non-pixelated) so the wall reads as a glowing vault, not a grid
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Dark outline colour of the ground tile per theme (used for ramp edges). */
export const GROUND_DARK = {
  overworld: '#000000',
  underground: '#081838',
  sky: '#482400',
  castle: '#181818'
};

export const SPRITE_BOUNDS = {
  goomba: spriteVerticalBounds(GOOMBA_1),
  koopa: spriteVerticalBounds(KOOPA_1),
  koopaShell: spriteVerticalBounds(KOOPA_SHELL),
  bug: spriteVerticalBounds(BUG_GRID),
  hedgehog: spriteVerticalBounds(HEDGEHOG_GRID),
  lizard: spriteVerticalBounds(LIZARD_GRID),
  snake: spriteVerticalBounds(SNAKE_GRID),
  cat: spriteVerticalBounds(CAT_GRID),
  pigeon: spriteVerticalBounds(PIGEON_GRID),
  cactus: spriteVerticalBounds(CACTUS_GRID),
  egg: spriteVerticalBounds(EGG_0),
  chest: spriteVerticalBounds(CHEST_CLOSED),
  mushroom: spriteVerticalBounds(MUSHROOM_GRID)
};

/**
 * Tileable pixel silhouette used for parallax background layers.
 * Kinds: mountains | hills | trees | clouds | islands | cave | castle
 */
export function createParallaxTexture(kind = 'hills') {
  const W = 128;
  const H = 40;
  const c = pixelCanvas(W, H);
  const ctx = c.getContext('2d');
  const colors = {
    mountains: '#5b7ea3',
    hills: '#2f6b46',
    trees: '#1b4332',
    clouds: '#ffffff',
    islands: '#4f8fd0',
    cave: '#0f2f4a',
    castle: '#22223a'
  };
  ctx.fillStyle = colors[kind] || colors.hills;

  if (kind === 'mountains') {
    // Two big snow-capped peaks + a low foothill ridge (tiles every 128px)
    const peaks = [
      { cx: 32, base: 34, tall: 34 },
      { cx: 96, base: 32, tall: 26 }
    ];
    for (const pk of peaks) {
      for (let i = 0; i < pk.tall; i++) {
        const w = Math.round(((i + 1) / pk.tall) * pk.base);
        ctx.fillRect(pk.cx - w, H - pk.tall + i, w * 2, 1);
      }
      // Snow cap: the top third in white
      ctx.fillStyle = '#dbeafe';
      const capTop = 0;
      const capH = Math.round(pk.tall * 0.32);
      for (let i = capTop; i < capH; i++) {
        const w = Math.round(((i + 1) / pk.tall) * pk.base * 0.42);
        ctx.fillRect(pk.cx - w, H - pk.tall + i, w * 2, 1);
      }
      ctx.fillStyle = colors.mountains;
    }
    ctx.fillRect(0, H - 4, W, 4);
  } else if (kind === 'hills' || kind === 'islands') {
    for (let x = 0; x < W; x += 4) {
      const t = x / W;
      const h = 14 + Math.sin(t * Math.PI * 2) * 8 + Math.sin(t * Math.PI * 6) * 3;
      const hh = Math.max(6, Math.round(h / 2) * 2);
      ctx.fillRect(x, H - hh, 4, hh);
    }
  } else if (kind === 'trees') {
    for (let x = 0; x < W; x += 16) {
      const tall = (x / 16) % 2 === 0;
      const top = H - (tall ? 30 : 22);
      ctx.fillRect(x + 7, top + 8, 3, H - top - 8);
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(x + 8 - (i + 1), top + i * 3, (i + 1) * 2, 3);
      }
    }
    ctx.fillRect(0, H - 6, W, 6);
  } else if (kind === 'clouds') {
    for (let x = 0; x < W; x += 32) {
      ctx.fillRect(x + 3, 22, 26, 4);
      ctx.fillRect(x + 8, 18, 16, 4);
      ctx.fillRect(x + 13, 14, 8, 4);
    }
  } else if (kind === 'cave') {
    ctx.fillRect(0, 0, W, 5);
    for (let x = 0; x < W; x += 12) {
      const drop = 8 + ((x / 12) % 3) * 8;
      ctx.fillRect(x + 3, 5, 4, drop);
    }
    ctx.fillRect(0, H - 6, W, 6);
    for (let x = 0; x < W; x += 16) ctx.fillRect(x + 6, H - 14, 4, 8);
  } else if (kind === 'castle') {
    ctx.fillRect(0, H - 24, W, 24);
    for (let x = 0; x < W; x += 16) {
      ctx.fillRect(x, H - 30, 9, 6);
      ctx.fillRect(x + 4, H - 12, 6, 12);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Friendly checkpoint face (smiling, then happy when activated). */
function createSmileyTexture(happy = false) {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(8, 8, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.fillRect(4, 5, 2, 2);
  ctx.fillRect(10, 5, 2, 2);
  if (happy) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(5, 9, 6, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 9, 6, 1);
  } else {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(6, 10, 4, 1);
    ctx.fillRect(5, 9, 1, 1);
    ctx.fillRect(10, 9, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// --- CRITTERS: butterfly, fish, rabbit (decorative, no collision) ---
const BUTTERFLY_GRID = [
  '................',
  '................',
  '....KK....KK....',
  '...KWWK..KWWK...',
  '..KWWWWKKWWWWK..',
  '..KWWWWKKWWWWK..',
  '...KWWWWWWWWK...',
  '....KWWKKWWK....',
  '.....KKWWKK.....',
  '.......KK.......',
  '......K..K......',
  '.....K....K.....',
  '................',
  '................',
  '................',
  '................'
 ];
const BUTTERFLY_PALETTE = { K: '#111827', W: '#f9a8d4' };

const FISH_GRID = [
  '................',
  '................',
  '................',
  '.....KKKK.......',
  '...KKWWWWKK.....',
  '..KWWWWWWWWK..KK',
  '.KWWKWWWWWWWKKWK',
  'KWWWWWWWWWWWWK.K',
  '.KWWWWWWWWWWKKWK',
  '..KWWWWWWWWK..KK',
  '...KKWWWWKK.....',
  '.....KKKK.......',
  '................',
  '................',
  '................',
  '................'
 ];
const FISH_PALETTE = { K: '#0f172a', W: '#fdba74' };

const RABBIT_GRID = [
  '................',
  '................',
  '....KK..KK......',
  '...KWWK.KWK.....',
  '...KWWWKKWWK....',
  '...KWWWWWWWK....',
  '...KWWKWWKWK....',
  '...KWWWWWWWK....',
  '....KWWWWWK.....',
  '....KKWWKK......',
  '...KWWWWWWK.....',
  '..KWWWWWWWWK....',
  '..KWWKWWKWWKKK..',
  '...KK..KK.......',
  '................',
  '................'
 ];
const RABBIT_PALETTE = { K: '#111827', W: '#f8fafc' };

/** Warm floating lantern for night levels. */
function createLanternTexture() {
  const c = pixelCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(4, 3, 8, 11);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(5, 4, 6, 9);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(4, 2, 8, 2);
  ctx.fillRect(5, 13, 6, 2);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(7, 6, 2, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Low sun disc with a warm halo (sunset levels). */
function createSunTexture() {
  const c = pixelCanvas(48, 48);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(24, 24, 6, 24, 24, 24);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  g.addColorStop(0.45, 'rgba(251, 146, 60, 0.45)');
  g.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(24, 24, 11, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Seamless vertical water flow for waterfalls (tiles in Y). */
function createWaterfallTexture() {
  const c = pixelCanvas(16, 32);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.fillRect(0, 0, 16, 32);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.6)';
  for (let x = 0; x < 16; x++) {
    const off = (x * 7) % 16;
    for (let y = 0; y < 32; y++) {
      if ((y + off) % 16 < 9) ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let x = 0; x < 16; x += 5) {
    const off = (x * 3) % 16;
    for (let y = 0; y < 32; y++) {
      if ((y + off) % 16 < 4) ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Seamless hanging vine (tiles vertically). */
function createVineTexture() {
  const c = pixelCanvas(8, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#166534';
  ctx.fillRect(3, 0, 2, 16);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(3, 0, 1, 16);
  ctx.fillStyle = '#4ade80';
  for (let i = 0; i < 4; i++) {
    const y = i * 4;
    ctx.fillRect(i % 2 === 0 ? 0 : 5, y, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

const BOUNCE_PALETTE = { K: '#1e1b4b', R: '#7c3aed', W: '#fde68a', S: '#fbbf24' };

/** Seamless wooden ladder (tiles vertically) — the climbable "upper road" access. */
function createLadderTexture() {
  const c = pixelCanvas(8, 16);
  const ctx = c.getContext('2d');
  // Rails
  ctx.fillStyle = '#7c3f13';
  ctx.fillRect(0, 0, 2, 16);
  ctx.fillRect(6, 0, 2, 16);
  ctx.fillStyle = '#c98f4a';
  ctx.fillRect(0, 0, 1, 16);
  ctx.fillRect(6, 0, 1, 16);
  // Rungs every 8 px so two rungs tile per sprite
  ctx.fillStyle = '#e0b070';
  ctx.fillRect(0, 2, 8, 2);
  ctx.fillRect(0, 10, 8, 2);
  ctx.fillStyle = '#8a5a22';
  ctx.fillRect(1, 4, 6, 1);
  ctx.fillRect(1, 12, 6, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// --- BANANA TREE (tropical decoration) ---
const BANANA_TREE_GRID = [
  '..L..GGGGGG..L..',
  '.LL.GGGGGGGG.LL.',
  'LLLLGGGGGGGGLLLL',
  '.LLLGGGYYGGGLLL.',
  '..LLGGYYYYGGLL..',
  '...GGGYYYYGGG...',
  '...GGGGYYGGGG...',
  '....GGGGGGGG....',
  '.....GGDDGG.....',
  '......DDDD......',
  '......BBBB......',
  '......BBBB......',
  '......BBBB......',
  '......BBBB......',
  '......BBBB......',
  '......BBBB......',
  '.....BBBBBB.....',
  '.....BBBBBB.....',
];
const BANANA_PALETTE = { G: '#16a34a', L: '#4ade80', D: '#166534', Y: '#fde047', B: '#78350f' };

/** Golden key + down arrow marker that hints at a secret room entrance. */
function createSecretKeyTexture() {
  const c = pixelCanvas(20, 28);
  const ctx = c.getContext('2d');
  // warm glow halo behind the key
  const g = ctx.createRadialGradient(10, 8, 2, 10, 8, 10);
  g.addColorStop(0, 'rgba(253, 224, 71, 0.7)');
  g.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 20, 20);
  // key bow (ring) + hole
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(10, 6, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a16207';
  ctx.beginPath();
  ctx.arc(10, 6, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // shaft + teeth
  ctx.fillStyle = '#facc15';
  ctx.fillRect(9, 9, 2.2, 7.4);
  ctx.fillRect(11.2, 11.6, 3, 1.9);
  ctx.fillRect(11.2, 14.6, 3, 1.9);
  // chunky down arrow pointing at the pipe
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(10, 27.4);
  ctx.lineTo(15.6, 20.6);
  ctx.lineTo(11.7, 20.6);
  ctx.lineTo(11.7, 18.2);
  ctx.lineTo(8.3, 18.2);
  ctx.lineTo(8.3, 20.6);
  ctx.lineTo(4.4, 20.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createMaterialLibrary() {
  const bonusBackdrop = createBonusBackdropTexture();
  const mk = (map, opts = {}) =>
    new THREE.MeshBasicMaterial({ map, transparent: !!opts.transparent, side: THREE.DoubleSide });

  return {
    question: mk(createNesQuestionTile()),
    used: mk(createNesUsedTile()),
    solid: mk(createNesSolidTile()),
    pipeBody: mk(createNesPipeBody()),
    pipeCap: mk(createNesPipeCap()),
    wood: new THREE.MeshBasicMaterial({ color: 0xfc9838 }),
    lava: new THREE.MeshBasicMaterial({ color: 0xe52521 }),
    bricks: {
      overworld: mk(createNesBrick('overworld')),
      underground: mk(createNesBrick('underground')),
      sky: mk(createNesBrick('sky')),
      castle: mk(createNesBrick('castle'))
    },
    groundTextures: {
      overworld: createNesGroundTile('overworld'),
      underground: createNesGroundTile('underground'),
      sky: createNesGroundTile('sky'),
      castle: createNesGroundTile('castle')
    },
    sprites: {
      marioIdle: spriteToTexture(MARIO_IDLE, MARIO_PALETTE, 4),
      marioWalk1: spriteToTexture(MARIO_WALK1, MARIO_PALETTE, 4),
      marioWalk2: spriteToTexture(MARIO_WALK2, MARIO_PALETTE, 4),
      marioJump: spriteToTexture(MARIO_JUMP, MARIO_PALETTE, 4),
      goomba1: spriteToTexture(GOOMBA_1, GOOMBA_PALETTE, 4),
      goomba2: spriteToTexture(GOOMBA_2, GOOMBA_PALETTE, 4),
      goombaSquish: spriteToTexture(GOOMBA_SQUISH, GOOMBA_PALETTE, 4),
      koopa1: spriteToTexture(KOOPA_1, KOOPA_PALETTE, 4),
      koopaShell: spriteToTexture(KOOPA_SHELL, KOOPA_PALETTE, 4),
      mushroom: spriteToTexture(MUSHROOM_GRID, MUSHROOM_PALETTE, 4),
      oneUp: spriteToTexture(MUSHROOM_GRID, ONEUP_PALETTE, 4),
      piranha: spriteToTexture(PIRANHA_GRID, PIRANHA_PALETTE, 4),
      boss: spriteToTexture(BOSS_GRID, BOSS_PALETTE, 4),
      coin: spriteToTexture(COIN_GRID, COIN_PALETTE, 4),
      star: spriteToTexture(STAR_GRID, STAR_PALETTE, 4),
      egg0: spriteToTexture(EGG_0, EGG_PALETTE, 4),
      egg1: spriteToTexture(EGG_1, EGG_PALETTE, 4),
      egg2: spriteToTexture(EGG_2, EGG_PALETTE, 4),
      bullet: spriteToTexture(BULLET_GRID, BULLET_PALETTE, 4),
      bug: spriteToTexture(BUG_GRID, BUG_PALETTE, 4),
      bird: spriteToTexture(BIRD_GRID, BIRD_PALETTE, 4),
      bee: spriteToTexture(BEE_GRID, BEE_PALETTE, 4),
      spider: spriteToTexture(SPIDER_GRID, SPIDER_PALETTE, 4),
      hedgehog: spriteToTexture(HEDGEHOG_GRID, HEDGEHOG_PALETTE, 4),
      lizard: spriteToTexture(LIZARD_GRID, LIZARD_PALETTE, 4),
      snake: spriteToTexture(SNAKE_GRID, SNAKE_PALETTE, 4),
      pigeon: spriteToTexture(PIGEON_GRID, PIGEON_PALETTE, 4),
      cat: spriteToTexture(CAT_GRID, CAT_PALETTE, 4),
      snowman: spriteToTexture(SNOWMAN_GRID, SNOWMAN_PALETTE, 4),
      magicMushroom: spriteToTexture(MAGIC_MUSHROOM_GRID, MAGIC_PALETTE, 4),
      chestClosed: spriteToTexture(CHEST_CLOSED, CHEST_PALETTE, 4),
      chestOpen: spriteToTexture(CHEST_OPEN, CHEST_PALETTE, 4),
      volcanoShot: spriteToTexture(VOLCANO_SHOT, VOLCANO_PALETTE, 4),
      tree: spriteToTexture(TREE_GRID, TREE_PALETTE, 4),
      snowTree: spriteToTexture(TREE_GRID, SNOW_TREE_PALETTE, 4),
      autumnTree: spriteToTexture(TREE_GRID, AUTUMN_TREE_PALETTE, 4),
      springTree: spriteToTexture(TREE_GRID, SPRING_TREE_PALETTE, 4),
      fireplace1: spriteToTexture(FIREPLACE_1, FIREPLACE_PALETTE, 4),
      fireplace2: spriteToTexture(FIREPLACE_2, FIREPLACE_PALETTE, 4),
      flowerRed: spriteToTexture(FLOWER_RED, FLOWER_PALETTE, 4),
      flowerPink: spriteToTexture(FLOWER_RED, FLOWER_BLUE_PALETTE, 4),
      smiley: createSmileyTexture(false),
      smileyHappy: createSmileyTexture(true),
      butterfly: spriteToTexture(BUTTERFLY_GRID, BUTTERFLY_PALETTE, 4),
      fish: spriteToTexture(FISH_GRID, FISH_PALETTE, 4),
      rabbit: spriteToTexture(RABBIT_GRID, RABBIT_PALETTE, 4),
      lantern: createLanternTexture(),
      sun: createSunTexture(),
      waterfall: createWaterfallTexture(),
      bouncePad: spriteToTexture(MUSHROOM_GRID, BOUNCE_PALETTE, 4),
      vine: createVineTexture(),
      ladder: createLadderTexture(),
      bananaTree: spriteToTexture(BANANA_TREE_GRID, BANANA_PALETTE, 4),
      secretKey: createSecretKeyTexture(),
      cactus: spriteToTexture(CACTUS_GRID, CACTUS_PALETTE, 4),
      blade: createSawBladeTexture(),
      leaf: spriteToTexture(LEAF_GRID, LEAF_PALETTE, 4),
      waterTile: createWaterTileTexture(),
      ripple: createRippleTexture(),
      moon: createMoonTexture()
    },
    // Shared solid-color materials reused by new features (no per-entity allocation)
    platformMetal: new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
    outline: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    platformCloud: new THREE.MeshBasicMaterial({ color: 0xf0f9ff }),
    // Secret bonus-room backdrop (shared, never disposed on level switch)
    bonusBackdrop
  };
}
