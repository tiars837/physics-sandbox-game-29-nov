// TumbleYard — mouse and keyboard input: tools, ghost preview, grabbing, ropes.
import { PART_SIZE } from './config.js';
import { localToWorld, makePinJoint, makeRope, makeWorldPin, worldAddJoint, worldRemove } from './physics.js';
import { spawnBall, spawnBox, spawnPin, spawnPlank, spawnWheel } from './parts.js';

export function createInput() {
  return {
    tool: 'grab',
    mouseX: 0, mouseY: 0,
    mouseDown: false,
    ghost: null, // {kind, x, y, w, h, r, angle}
    ghostAngle: 0,
    hoverBody: null,
    ropeFrom: null, // body the rope tool has picked first
    dragging: null, // body currently grabbed
  };
}

export function bodyAtPoint(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.ground) continue; // the floor is not pickable
    if (b.fixed && b.color === '#5b6470' && b.w > 100) continue; // crane steel is scenery
    if (b.kind === 'circle') {
      const dx = x - b.x, dy = y - b.y;
      if (dx * dx + dy * dy <= b.r * b.r) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}

function updateGhost(input) {
  const t = input.tool;
  const a = input.ghostAngle;
  if (t === 'box') input.ghost = { kind: 'box', x: input.mouseX, y: input.mouseY, w: PART_SIZE.box, h: PART_SIZE.box, angle: 0 };
  else if (t === 'ball') input.ghost = { kind: 'circle', x: input.mouseX, y: input.mouseY, r: PART_SIZE.ball, angle: 0 };
  else if (t === 'plank') input.ghost = { kind: 'box', x: input.mouseX, y: input.mouseY, w: PART_SIZE.plankW, h: PART_SIZE.plankH, angle: a };
  else if (t === 'wheel') input.ghost = { kind: 'circle', x: input.mouseX, y: input.mouseY, r: PART_SIZE.wheel, angle: 0 };
  else if (t === 'pin') input.ghost = { kind: 'circle', x: input.mouseX, y: input.mouseY, r: PART_SIZE.pin, angle: 0 };
  else input.ghost = null;
}

export function inputMouseMove(world, input, x, y) {
  input.mouseX = x; input.mouseY = y;
  input.hoverBody = bodyAtPoint(world, x, y);
  if (world.mouseJoint) { world.mouseJoint.tx = x; world.mouseJoint.ty = y; }
  updateGhost(input);
}

export function inputMouseDown(world, input, x, y) {
  input.mouseDown = true;
  input.mouseX = x; input.mouseY = y;
  const t = input.tool;
  if (t === 'grab') {
    const b = bodyAtPoint(world, x, y);
    if (b && !b.fixed) {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      world.mouseJoint = { body: b, lx, ly, tx: x, ty: y };
      input.dragging = b;
    }
    return;
  }
  if (t === 'box') spawnBox(world, x, y);
  else if (t === 'ball') spawnBall(world, x, y);
  else if (t === 'plank') spawnPlank(world, x, y, input.ghostAngle);
  else if (t === 'wheel') spawnWheel(world, x, y);
  else if (t === 'pin') {
    const b = bodyAtPoint(world, x, y);
    if (b && !b.fixed) {
      // Pin the body to the world at the clicked point.
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      worldAddJoint(world, makeWorldPin(b, { x: lx, y: ly }, x, y));
      spawnPin(world, x, y);
    } else {
      spawnPin(world, x, y);
    }
  } else if (t === 'rope') {
    const b = bodyAtPoint(world, x, y);
    if (!b || b.fixed) return;
    if (!input.ropeFrom) {
      input.ropeFrom = b;
      return;
    }
    if (input.ropeFrom === b) { input.ropeFrom = null; return; }
    const p1 = { x: input.ropeFrom.x, y: input.ropeFrom.y };
    const p2 = { x: b.x, y: b.y };
    const rest = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const la = { x: 0, y: 0 };
    const lb = { x: 0, y: 0 };
    worldAddJoint(world, makeRope(input.ropeFrom, la, b, lb, rest));
    input.ropeFrom = null;
  } else if (t === 'erase') {
    const b = bodyAtPoint(world, x, y);
    if (b) worldRemove(world, b);
  }
  updateGhost(input);
}

export function inputMouseUp(world, input) {
  input.mouseDown = false;
  world.mouseJoint = null;
  input.dragging = null;
}

export function inputWheel(input, deltaY) {
  if (input.tool === 'plank') {
    input.ghostAngle += (deltaY > 0 ? 1 : -1) * Math.PI / 12;
    updateGhost(input);
  }
}

export function inputKey(input, key) {
  const toolKeys = { 1: 'grab', 2: 'box', 3: 'ball', 4: 'plank', 5: 'wheel', 6: 'pin', 7: 'rope', 8: 'erase' };
  if (toolKeys[key]) {
    input.tool = toolKeys[key];
    input.ropeFrom = null;
    updateGhost(input);
    return null;
  }
  return key; // let the game handle space / c / r / g
}

// Convert a client position on the canvas element to game coordinates.
export function canvasPos(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height),
  };
}
