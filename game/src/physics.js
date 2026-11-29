// TumbleYard — a small impulse-based rigid-body engine, written from scratch.
// Bodies are circles or boxes. Box-box contacts use a clipping manifold (Box2D-lite
// style) so stacked towers stand still instead of jittering apart.

let nextBodyId = 1;

export function makeBody(kind, opts) {
  const b = {
    id: nextBodyId++,
    kind, // 'circle' | 'box'
    x: opts.x, y: opts.y,
    vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, angVel: opts.angVel || 0,
    w: opts.w || 0, h: opts.h || 0, r: opts.r || 0,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.6,
    color: opts.color || '#e07840',
    label: opts.label || '',
    fixed: !!opts.fixed, // pinned to the world; never moves
    dead: false,
  };
  const density = opts.density ?? 1;
  if (kind === 'circle') {
    b.mass = Math.PI * b.r * b.r * density;
    b.inertia = 0.5 * b.mass * b.r * b.r;
  } else {
    b.mass = b.w * b.h * density;
    b.inertia = (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  }
  if (b.fixed) { b.mass = 0; b.inertia = 0; }
  b.invMass = b.mass > 0 ? 1 / b.mass : 0;
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  return b;
}

function cross2(ax, ay, bx, by) { return ax * by - ay * bx; }

function bodyPointVelocity(b, px, py) {
  const rx = px - b.x, ry = py - b.y;
  return { x: b.vx - b.angVel * ry, y: b.vy + b.angVel * rx };
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.invMass === 0) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x, ry = py - b.y;
  b.angVel += b.invInertia * cross2(rx, ry, ix, iy);
}

// Rotate a local point into world space using the body's angle.
export function localToWorld(b, lx, ly) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

export function boxCorners(b) {
  const hw = b.w / 2, hh = b.h / 2;
  return [
    localToWorld(b, -hw, -hh),
    localToWorld(b, hw, -hh),
    localToWorld(b, hw, hh),
    localToWorld(b, -hw, hh),
  ];
}

export function boxAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectOnto(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// --- contact solving ---------------------------------------------------------

function solveContact(a, b, px, py, nx, ny, penetration) {
  const ra = { x: px - a.x, y: py - a.y };
  const rb = { x: px - b.x, y: py - b.y };
  const va = bodyPointVelocity(a, px, py);
  const vb = bodyPointVelocity(b, px, py);
  const rvx = vb.x - va.x, rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  const restitution = Math.min(a.restitution, b.restitution);
  const invMassSum =
    a.invMass + b.invMass +
    a.invInertia * Math.pow(cross2(ra.x, ra.y, nx, ny), 2) +
    b.invInertia * Math.pow(cross2(rb.x, rb.y, nx, ny), 2);
  if (invMassSum === 0) return;
  // Restitution only when the impact is fast enough to matter.
  let jn = -(vn - (vn < -120 ? -restitution * vn : 0)) / invMassSum;
  if (jn < 0) jn = 0;
  const ix = jn * nx, iy = jn * ny;
  applyImpulse(a, -ix, -iy, px, py);
  applyImpulse(b, ix, iy, px, py);
  // Friction, Coulomb-style, capped by the normal impulse. The friction
  // impulse uses the effective mass along the TANGENT (not the normal's):
  // reusing the normal's would under-damp contacts near a body's ends.
  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const invMassSumT =
    a.invMass + b.invMass +
    a.invInertia * Math.pow(cross2(ra.x, ra.y, tx, ty), 2) +
    b.invInertia * Math.pow(cross2(rb.x, rb.y, tx, ty), 2);
  let jt = -vt / invMassSumT;
  const maxFriction = mu * jn;
  if (jt > maxFriction) jt = maxFriction;
  if (jt < -maxFriction) jt = -maxFriction;
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
  // Positional correction (Baumgarte-lite, split evenly by inverse mass).
  const percent = 0.8, slop = 0.1;
  const corr = Math.max(penetration - slop, 0) * percent / (a.invMass + b.invMass || 1);
  a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
  b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const rSum = a.r + b.r;
  if (distSq >= rSum * rSum || distSq === 0) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist, ny = dy / dist;
  solveContact(a, b, a.x + nx * a.r, a.y + ny * a.r, nx, ny, rSum - dist);
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const ddx = lx - cx, ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.r * circle.r) return;
  let nx, ny, penetration, px, py;
  if (distSq > 1e-9) {
    // Circle centre outside the box: contact on the closest face point.
    const dist = Math.sqrt(distSq);
    const wx = (cx * Math.cos(box.angle) - cy * Math.sin(box.angle)) + box.x;
    const wy = (cx * Math.sin(box.angle) + cy * Math.cos(box.angle)) + box.y;
    nx = (circle.x - wx) / dist; ny = (circle.y - wy) / dist;
    penetration = circle.r - dist;
    px = wx; py = wy;
  } else {
    // Circle centre inside the box: push out along the shallowest face.
    const pxOut = hw - Math.abs(lx), pyOut = hh - Math.abs(ly);
    if (pxOut < pyOut) {
      const sign = lx >= 0 ? 1 : -1;
      nx = sign * Math.cos(box.angle); ny = sign * Math.sin(box.angle);
      penetration = circle.r + pxOut;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -sign * Math.sin(box.angle); ny = sign * Math.cos(box.angle);
      penetration = circle.r + pyOut;
    }
    px = circle.x; py = circle.y;
  }
  solveContact(box, circle, px, py, nx, ny, penetration);
}

// Clip an open segment (a list of points in order) against a half-plane:
// keep the points with dot(p, n) <= offset, adding crossings where it cuts.
function clipSegment(points, nx, ny, offset) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const p = points[i];
    const q = points[i + 1];
    const dp = p.x * nx + p.y * ny - offset;
    const dq = q.x * nx + q.y * ny - offset;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  const last = points[points.length - 1];
  if (last && last.x * nx + last.y * ny - offset <= 0) out.push(last);
  return out;
}

// One of the two corners of a box that lie on the face whose outward normal
// is (nx, ny): index 0 or 1 picks which end of the face. The two corners on
// a face share the largest dot product along the face normal.
function faceCorner(corners, nx, ny, index) {
  const dots = corners.map((p) => p.x * nx + p.y * ny);
  const order = [0, 1, 2, 3].sort((i, j) => dots[j] - dots[i]);
  return corners[order[index]];
}

function collideBoxBox(a, b) {
  const axesA = boxAxes(a), axesB = boxAxes(b);
  const cornersA = boxCorners(a), cornersB = boxCorners(b);
  let bestOverlap = Infinity, bestAxis = null, bestIsA = true;
  const axes = [
    { ax: axesA[0], fromA: true }, { ax: axesA[1], fromA: true },
    { ax: axesB[0], fromA: false }, { ax: axesB[1], fromA: false },
  ];
  for (const { ax, fromA } of axes) {
    const pa = projectOnto(cornersA, ax.x, ax.y);
    const pb = projectOnto(cornersB, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return; // separating axis: no collision
    if (overlap < bestOverlap) { bestOverlap = overlap; bestAxis = ax; bestIsA = fromA; }
  }
  // Normal must point from A toward B.
  let nx = bestAxis.x, ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Reference face: the face of the box whose axis won, most facing the other box.
  // toInc points from the reference box toward the incident box; the reference
  // face's outward normal must point along toInc. (When the winning axis came
  // from B, the incident box sits in the -n direction from the reference box,
  // so the face normal must be -n, not +n.)
  const ref = bestIsA ? a : b;
  const inc = bestIsA ? b : a;
  const sgn = bestIsA ? 1 : -1;
  const toIncX = nx * sgn, toIncY = ny * sgn;
  const toRefX = -toIncX, toRefY = -toIncY;
  const refAxes = boxAxes(ref);
  const faceAxis = Math.abs(refAxes[0].x * toIncX + refAxes[0].y * toIncY) >
    Math.abs(refAxes[1].x * toIncX + refAxes[1].y * toIncY) ? refAxes[0] : refAxes[1];
  let fx = faceAxis.x, fy = faceAxis.y;
  if (fx * toIncX + fy * toIncY < 0) { fx = -fx; fy = -fy; }
  const refCorners = boxCorners(ref);
  // Incident face: the two corners of the incident box that lie on the face
  // most facing the reference box (the two corners with the largest dot
  // along the incident face normal). The face is the segment between them —
  // NOT a segment centred on one corner, which would shift every contact by
  // half a face length and inject a systematic torque.
  const incAxes = boxAxes(inc);
  const incAxis = Math.abs(incAxes[0].x * toRefX + incAxes[0].y * toRefY) >
    Math.abs(incAxes[1].x * toRefX + incAxes[1].y * toRefY) ? incAxes[0] : incAxes[1];
  let ix = incAxis.x, iy = incAxis.y;
  if (ix * toRefX + iy * toRefY < 0) { ix = -ix; iy = -iy; }
  const incCorners = boxCorners(inc);
  const p1 = faceCorner(incCorners, ix, iy, 0);
  const p2 = faceCorner(incCorners, ix, iy, 1);
  // Reference face span, from its own two corners (not from one corner plus
  // a half-length, which would shift the clip window by half a face).
  const refFace0 = faceCorner(refCorners, fx, fy, 0);
  const refFace1 = faceCorner(refCorners, fx, fy, 1);
  const tangent = { x: -fy, y: fx };
  const faceCenter =
    ((refFace0.x + refFace1.x) / 2) * tangent.x + ((refFace0.y + refFace1.y) / 2) * tangent.y;
  const refHalf =
    Math.abs(((refFace0.x - refFace1.x) / 2) * tangent.x + ((refFace0.y - refFace1.y) / 2) * tangent.y);
  const facePoint = refFace0;
  let clipped = clipSegment([p1, p2], tangent.x, tangent.y, faceCenter + refHalf);
  clipped = clipSegment(clipped, -tangent.x, -tangent.y, -(faceCenter - refHalf));
  let contacts = 0;
  for (const p of clipped) {
    const sep = (p.x - facePoint.x) * fx + (p.y - facePoint.y) * fy;
    if (sep <= 0) {
      // Penetration is how far the point lies below the reference face.
      solveContact(a, b, p.x, p.y, nx, ny, -sep);
      contacts++;
    }
  }
  if (contacts === 0) {
    // Fallback: single deepest-point contact so the pair never tunnels silently.
    solveContact(a, b, (a.x + b.x) / 2, (a.y + b.y) / 2, nx, ny, bestOverlap);
  }
}

function collidePair(a, b) {
  if (a.fixed && b.fixed) return;
  if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(a, b);
  else if (a.kind === 'circle' && b.kind === 'box') collideCircleBox(a, b);
  else if (a.kind === 'box' && b.kind === 'circle') collideCircleBox(b, a);
  else collideBoxBox(a, b);
}

// --- joints ------------------------------------------------------------------

export function makePinJoint(bodyA, localA, bodyB, localB) {
  return { type: 'pin', a: bodyA, la: localA, b: bodyB, lb: localB };
}

export function makeWorldPin(body, local, wx, wy) {
  return { type: 'pin', a: body, la: local, b: null, lb: null, wx, wy };
}

export function makeRope(bodyA, localA, bodyB, localB, restLength) {
  return { type: 'rope', a: bodyA, la: localA, b: bodyB, lb: localB, rest: restLength };
}

function solveJoint(j, h) {
  const pa = localToWorld(j.a, j.la.x, j.la.y);
  let pb;
  if (j.b) pb = localToWorld(j.b, j.lb.x, j.lb.y);
  else pb = { x: j.wx, y: j.wy };
  const dx0 = pb.x - pa.x, dy0 = pb.y - pa.y;
  const dist = Math.hypot(dx0, dy0);
  if (dist < 1e-9) return;
  const dx = dx0 / dist, dy = dy0 / dist;
  const ra = { x: pa.x - j.a.x, y: pa.y - j.a.y };
  const rb = j.b ? { x: pb.x - j.b.x, y: pb.y - j.b.y } : { x: 0, y: 0 };
  const invMassSum =
    j.a.invMass + (j.b ? j.b.invMass : 0) +
    j.a.invInertia * Math.pow(cross2(ra.x, ra.y, dx, dy), 2) +
    (j.b ? j.b.invInertia * Math.pow(cross2(rb.x, rb.y, dx, dy), 2) : 0);
  if (invMassSum === 0) return;
  // Sequential impulse with a Baumgarte bias: the constraint is solved on
  // velocities, so repeated iterations converge instead of over-correcting.
  const va = bodyPointVelocity(j.a, pa.x, pa.y);
  const vb = j.b ? bodyPointVelocity(j.b, pb.x, pb.y) : { x: 0, y: 0 };
  const vn = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
  const beta = 0.2;
  // Cap the bias velocity: a large initial error must pull the joint together
  // over several frames, not in one explosive correction.
  const maxBias = 240;
  if (j.type === 'pin') {
    const bias = Math.min((beta * dist) / h, maxBias);
    const lambda = -(vn + bias) / invMassSum;
    applyImpulse(j.a, -lambda * dx, -lambda * dy, pa.x, pa.y);
    if (j.b) applyImpulse(j.b, lambda * dx, lambda * dy, pb.x, pb.y);
  } else if (j.type === 'rope' && dist > j.rest) {
    // A rope only pulls, never pushes.
    const bias = Math.min((beta * (dist - j.rest)) / h, maxBias);
    const lambda = -(vn + bias) / invMassSum;
    if (lambda > 0) return; // would push the bodies apart; a rope cannot
    applyImpulse(j.a, -lambda * dx, -lambda * dy, pa.x, pa.y);
    if (j.b) applyImpulse(j.b, lambda * dx, lambda * dy, pb.x, pb.y);
  }
}

// --- the world -----------------------------------------------------------------

export function createWorld(groundY) {
  const world = {
    bodies: [],
    joints: [],
    groundY,
    gravity: 1400,
    mouseJoint: null, // {body, lx, ly, tx, ty}
  };
  // The floor is a real fixed body, not a teleport plane: a box tipping on
  // the floor is pushed back by the contact at its lowest corner, which is
  // what keeps stacks from wedging themselves apart. It is flagged `ground`
  // so rendering, picking and the parts counter all ignore it.
  const ground = makeBody('box', {
    x: 640, y: groundY + 100, w: 10000, h: 200, fixed: true,
    color: '#5b6470', restitution: 0.15, friction: 0.6,
  });
  ground.ground = true;
  world.bodies.push(ground);
  world.groundBody = ground;
  return world;
}

export function worldAdd(world, body) { world.bodies.push(body); return body; }
export function worldAddJoint(world, joint) { world.joints.push(joint); return joint; }

export function worldRemove(world, body) {
  body.dead = true;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  if (world.mouseJoint && world.mouseJoint.body === body) world.mouseJoint = null;
}

export function worldClear(world) {
  // Keep the floor: it is part of the world, not a part the player built.
  world.bodies = world.groundBody ? [world.groundBody] : [];
  world.joints = [];
  world.mouseJoint = null;
}

export function worldStep(world, dt) {
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    // Integrate forces.
    for (const b of world.bodies) {
      if (b.fixed) continue;
      b.vy += world.gravity * h;
      b.vx *= (1 - 0.002);
      b.vy *= (1 - 0.002);
      b.angVel *= (1 - 0.02);
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
    }
    // Walls as static planes (the floor is a real fixed body, so it can
    // push back with torque; see createWorld).
    for (const b of world.bodies) {
      if (b.fixed) continue;
      const xs = b.kind === 'circle'
        ? [b.x - b.r, b.x + b.r]
        : boxCorners(b).map((p) => p.x);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      if (minX < 0) { b.x -= minX; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
      if (maxX > 1280) { b.x -= (maxX - 1280); if (b.vx > 0) b.vx = -b.vx * b.restitution; }
    }
    // Mouse spring: pull the grabbed point toward the cursor with a damped
    // spring, expressed as a velocity change so it stays stable.
    const mj = world.mouseJoint;
    if (mj && mj.body && !mj.body.dead) {
      const p = localToWorld(mj.body, mj.lx, mj.ly);
      const v = bodyPointVelocity(mj.body, p.x, p.y);
      const wantX = (mj.tx - p.x) * 10, wantY = (mj.ty - p.y) * 10;
      const rx = p.x - mj.body.x, ry = p.y - mj.body.y;
      const effMass = 1 / (mj.body.invMass + mj.body.invInertia * (rx * rx + ry * ry) || 1);
      const jx = (wantX - v.x) * effMass * 0.25;
      const jy = (wantY - v.y) * effMass * 0.25;
      applyImpulse(mj.body, jx, jy, p.x, p.y);
    }
    // Solve collisions and joints, several passes for stable stacks.
    for (let iter = 0; iter < 10; iter++) {
      for (const j of world.joints) solveJoint(j, h);
      const bodies = world.bodies;
      for (let i = 0; i < bodies.length; i++) {
        for (let k = i + 1; k < bodies.length; k++) {
          collidePair(bodies[i], bodies[k]);
        }
      }
    }
  }
}

// Highest point of any dynamic body, in metres above the ground.
export function worldTopHeight(world, pxPerM) {
  let top = world.groundY;
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const corners = b.kind === 'box' ? boxCorners(b) : [{ x: b.x, y: b.y - b.r }];
    for (const p of corners) top = Math.min(top, p.y);
  }
  return Math.max(0, (world.groundY - top) / pxPerM);
}
