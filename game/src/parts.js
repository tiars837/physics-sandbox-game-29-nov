// TumbleYard — part factories and ready-made structures.
import { makeBody, makePinJoint, makeRope, makeWorldPin, worldAdd, worldAddJoint } from './physics.js';
import { COLORS, GROUND_Y, PART_SIZE } from './config.js';

const BOX_COLORS = ['#e07840', '#e8a13c', '#d95f4b', '#c96a8b', '#7a9e4b'];
const BALL_COLORS = ['#3f8efc', '#37b6a9', '#9b6dd6', '#e05252'];
let colorCursor = 0;
function nextColor(list) { return list[(colorCursor++) % list.length]; }

export function spawnBox(world, x, y, angle = 0, size = PART_SIZE.box) {
  return worldAdd(world, makeBody('box', {
    x, y, angle, w: size, h: size,
    color: nextColor(BOX_COLORS), restitution: 0.1, friction: 0.7,
  }));
}

export function spawnBall(world, x, y, r = PART_SIZE.ball) {
  return worldAdd(world, makeBody('circle', {
    x, y, r, color: nextColor(BALL_COLORS), restitution: 0.45, friction: 0.4,
  }));
}

export function spawnPlank(world, x, y, angle = 0, len = PART_SIZE.plankW) {
  return worldAdd(world, makeBody('box', {
    x, y, angle, w: len, h: PART_SIZE.plankH,
    color: COLORS.plank, restitution: 0.1, friction: 0.8, density: 0.7,
  }));
}

export function spawnWheel(world, x, y, r = PART_SIZE.wheel) {
  return worldAdd(world, makeBody('circle', {
    x, y, r, color: COLORS.wheel, restitution: 0.2, friction: 1.0,
  }));
}

export function spawnPin(world, x, y) {
  return worldAdd(world, makeBody('circle', {
    x, y, r: PART_SIZE.pin, color: COLORS.pin, fixed: true,
  }));
}

// A car: a plank chassis with two wheels on axle pins, ready to roll.
// The axle pins join the wheel centres to points on the chassis 34 px below
// its centre (the wheel tops touch the chassis underside), so the wheels hang
// under the chassis instead of being pulled into its middle.
export function spawnCar(world, x, y) {
  const chassis = spawnPlank(world, x, y, 0, 170);
  chassis.color = '#4a7ec2';
  const wheelR = 26;
  const w1 = spawnWheel(world, x - 55, y + 34, wheelR);
  const w2 = spawnWheel(world, x + 55, y + 34, wheelR);
  worldAddJoint(world, makePinJoint(chassis, { x: -55, y: 34 }, w1, { x: 0, y: 0 }));
  worldAddJoint(world, makePinJoint(chassis, { x: 55, y: 34 }, w2, { x: 0, y: 0 }));
  return { chassis, w1, w2 };
}

// --- presets -------------------------------------------------------------------

export function presetTower(world, cx = 640) {
  // A tall tower of crate pairs bridged by planks: every plank rests on two
  // crates, so no plank ever balances on a single narrow support (a plank
  // on one crate is a seesaw and the tower walks itself apart). Six levels
  // plus a cap crate: 12 m tall, stands still on its own.
  const size = PART_SIZE.box;
  let top = GROUND_Y;
  for (let row = 0; row < 6; row++) {
    spawnBox(world, cx - size / 2, top - size / 2 + 1, 0, size);
    spawnBox(world, cx + size / 2, top - size / 2 + 1, 0, size);
    top -= size - 1;
    spawnPlank(world, cx, top - PART_SIZE.plankH / 2 + 1, 0, 150);
    top -= PART_SIZE.plankH - 1;
  }
  spawnBox(world, cx, top - size / 2 + 1, 0, size);
}

export function presetPyramid(world, cx = 640) {
  const size = PART_SIZE.box;
  const rows = 6;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = GROUND_Y - size / 2 - row * (size + 1);
    for (let i = 0; i < count; i++) {
      spawnBox(world, cx + (i - (count - 1) / 2) * (size + 1), y, 0, size);
    }
  }
}

export function presetBridge(world) {
  // Two stone pillars with a plank deck pinned across the gap.
  worldAdd(world, makeBody('box', { x: 300, y: GROUND_Y - 60, w: 70, h: 120, color: '#8d97a3', fixed: true }));
  worldAdd(world, makeBody('box', { x: 980, y: GROUND_Y - 60, w: 70, h: 120, color: '#8d97a3', fixed: true }));
  const span = 980 - 300;
  const planks = 5;
  for (let i = 0; i < planks; i++) {
    const x = 300 + (span / planks) * (i + 0.5);
    // Deck planks exactly edge to edge (no overlap) so they start at rest.
    const p = spawnPlank(world, x, GROUND_Y - 128, 0, span / planks);
    if (i === 0) worldAddJoint(world, makeWorldPin(p, { x: -p.w / 2 + 8, y: 0 }, 300, GROUND_Y - 128));
    if (i === planks - 1) worldAddJoint(world, makeWorldPin(p, { x: p.w / 2 - 8, y: 0 }, 980, GROUND_Y - 128));
    if (i > 0) {
      const prev = world.bodies[world.bodies.length - 2];
      worldAddJoint(world, makePinJoint(prev, { x: prev.w / 2 - 6, y: 0 }, p, { x: -p.w / 2 + 6, y: 0 }));
    }
  }
  spawnCar(world, 420, GROUND_Y - 190);
}

export function presetDomino(world) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x = 240 + i * 52;
    worldAdd(world, makeBody('box', {
      x, y: GROUND_Y - 45, angle: 0, w: 14, h: 90,
      color: i % 2 ? '#3f8efc' : '#e05252', restitution: 0.05, friction: 0.5,
    }));
  }
  spawnBall(world, 150, GROUND_Y - 120, 30);
}

export function presetWrecker(world) {
  presetTower(world, 880);
  // A crane post and a long arm over the tower; the heavy ball hangs from the
  // arm pulled back to the left, so it swings down and smashes into the tower.
  worldAdd(world, makeBody('box', { x: 560, y: GROUND_Y - 170, w: 36, h: 340, color: '#5b6470', fixed: true }));
  worldAdd(world, makeBody('box', { x: 730, y: GROUND_Y - 330, w: 340, h: 24, color: '#5b6470', fixed: true }));
  const ball = worldAdd(world, makeBody('circle', {
    x: 700, y: GROUND_Y - 200, r: 42, color: '#2b2f36', restitution: 0.2, friction: 0.5, density: 3,
  }));
  ball.label = 'wrecker';
  // Rope from the crane arm (850, 322) to the top of the ball; taut at rest 168.
  worldAddJoint(world, { type: 'rope', a: ball, la: { x: 0, y: -42 }, b: null, lb: null, wx: 850, wy: GROUND_Y - 318, rest: 168 });
}
