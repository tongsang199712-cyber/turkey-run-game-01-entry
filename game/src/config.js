// Turkey Run — tuning constants. One place for every number that shapes the feel.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const GROUND_Y = 648; // y of the ground line in view space
export const PX_PER_M = 50; // world pixels per metre of escape distance

export const STAGES = [
  {
    id: 'farmyard',
    name: 'The Farmyard',
    sub: 'Dawn breaks. The farmer is coming — RUN!',
    skyTop: '#f9c784', skyMid: '#f7b267', skyBot: '#e07a3f',
    ground: '#8a5a2b', groundTop: '#a9713a', grass: '#7fae4c',
    speed: 410, lengthM: 300,
    obstacles: ['fence', 'hay', 'mud', 'scarecrow'],
    pickupRate: 0.55,
  },
  {
    id: 'barn',
    name: 'The Barn',
    sub: 'Hay bales, pitchforks and nowhere to hide.',
    skyTop: '#6b4a2f', skyMid: '#8a5a34', skyBot: '#5d3a22',
    ground: '#6e4525', groundTop: '#8a5a2b', grass: '#c9a227',
    speed: 480, lengthM: 320,
    obstacles: ['crate', 'pitchfork', 'lantern', 'hay'],
    pickupRate: 0.5,
  },
  {
    id: 'kitchen',
    name: 'The Kitchen',
    sub: 'The oven is hot and the carving knife is out!',
    skyTop: '#3f2a33', skyMid: '#6b3540', skyBot: '#4a2430',
    ground: '#4c3a35', groundTop: '#6b4f45', grass: '#b08968',
    speed: 550, lengthM: 340,
    obstacles: ['oven', 'knife', 'pot', 'rollingpin'],
    pickupRate: 0.5,
  },
];

export const PLAYER = {
  x: 280, // fixed screen x of the turkey
  w: 62, h: 74,
  slideW: 84, slideH: 40,
  jumpV: -980, // px/s
  gravity: 2600,
  dashSpeed: 620, // extra px/s while dashing
  dashTime: 0.45,
  dashCooldown: 2.2,
  slideTime: 0.7,
};

export const FARMER = {
  startGap: 300, // px behind the turkey
  maxGap: 340,
  catchGap: 26,
  creepPerSecond: 5, // he slowly gains on you just by running — corn pushes him back
  stumbleClose: 130, // px he gains when you trip
  cornOpen: 16, // px he loses per corn eaten
  featherOpen: 55, // px he loses per golden feather
};

export const GAME = {
  lives: 3,
  invincibleAfterHit: 1.6, // seconds
  cornScore: 10,
  featherScore: 50,
  pieScore: 25,
  meterScore: 1, // points per metre run
  minGapBetweenObstacles: 300,
  maxGapBetweenObstacles: 640,
};
