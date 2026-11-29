// TumbleYard — physics sandbox. Configuration: world scale, palette, tools, presets.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PX_PER_M = 40; // 40 pixels per metre; heights are shown in metres
export const GRAVITY = 1400; // px per second squared
export const FIXED_DT = 1 / 60;
export const GROUND_Y = 640; // top of the ground in pixels

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#dff3ff',
  hillFar: '#a8d5a2',
  hillNear: '#8cc184',
  ground: '#6b8e4e',
  groundTop: '#7ba05b',
  box: '#e07840',
  boxDark: '#b85a2c',
  ball: '#3f8efc',
  plank: '#c98f4e',
  plankDark: '#9c6b32',
  wheel: '#2b2f36',
  wheelHub: '#f2c14e',
  pin: '#5b6470',
  rope: '#8a6d3b',
  ghost: 'rgba(255,255,255,0.55)',
  text: '#22303c',
  panel: 'rgba(255,255,255,0.92)',
  accent: '#e07840',
};

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'Drag parts around' },
  { id: 'box', name: 'Box', key: '2', hint: 'Click to drop a crate' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'Click to drop a ball' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'Click to place, wheel to rotate' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'Click to drop a wheel' },
  { id: 'pin', name: 'Pin', key: '6', hint: 'Click a part to pin it in place' },
  { id: 'rope', name: 'Rope', key: '7', hint: 'Click two parts to tie them' },
  { id: 'erase', name: 'Erase', key: '8', hint: 'Click a part to remove it' },
];

export const PRESETS = [
  { id: 'tower', name: 'Tower' },
  { id: 'pyramid', name: 'Pyramid' },
  { id: 'bridge', name: 'Bridge' },
  { id: 'car', name: 'Car' },
  { id: 'domino', name: 'Dominoes' },
  { id: 'wrecker', name: 'Wrecking ball' },
];

export const PART_SIZE = {
  box: 56,
  ball: 26,
  plankW: 150,
  plankH: 16,
  wheel: 24,
  pin: 10,
};
