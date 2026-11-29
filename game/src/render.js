// TumbleYard — canvas rendering: sky, ground, parts, ropes, ghost preview, HUD.
import { COLORS, GROUND_Y, PX_PER_M, VIEW_H, VIEW_W } from './config.js';
import { boxCorners, localToWorld } from './physics.js';

// Fixed clouds, so every render of the same scene looks the same.
const CLOUDS = [
  { x: 150, y: 90, s: 1.0 }, { x: 480, y: 60, s: 0.7 }, { x: 820, y: 110, s: 1.2 },
  { x: 1120, y: 70, s: 0.8 }, { x: 660, y: 150, s: 0.55 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.35)';
  ctx.beginPath(); ctx.arc(1120, 90, 60, 0, Math.PI * 2); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of CLOUDS) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 26 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 28 * c.s, c.y + 6 * c.s, 20 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x - 28 * c.s, c.y + 8 * c.s, 18 * c.s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, 480, 640, GROUND_Y);
  ctx.quadraticCurveTo(960, 500, 1280, GROUND_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 560, 520, GROUND_Y);
  ctx.quadraticCurveTo(900, 540, 1280, GROUND_Y);
  ctx.closePath(); ctx.fill();
  // Ground.
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 8);
  // Height ruler on the left: a mark every metre.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  for (let m = 1; m <= 12; m++) {
    const y = GROUND_Y - m * PX_PER_M;
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(m % 5 === 0 ? 26 : 18, y); ctx.stroke();
    if (m % 5 === 0) ctx.fillText(m + 'm', 30, y + 4);
  }
}

function drawBody(ctx, b) {
  if (b.ground) return; // the floor body is physics only; the ground is drawn as scenery
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'circle') {
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.stroke();
    if (b.label === 'wrecker') {
      // Steel ball with a highlight and a chain link.
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -b.r); ctx.lineTo(0, -b.r - 8); ctx.stroke();
    } else if (b.color === COLORS.wheel) {
      // Wheel: hub and spokes.
      ctx.fillStyle = COLORS.wheelHub;
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * b.r * 0.35, Math.sin(a) * b.r * 0.35);
        ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
        ctx.stroke();
      }
    } else {
      // Ball: a shine and a seam so spin is visible.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.9, 0); ctx.stroke();
    }
  } else {
    const hw = b.w / 2, hh = b.h / 2;
    ctx.fillStyle = b.color;
    roundRect(ctx, -hw, -hh, b.w, b.h, 5);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.stroke();
    if (b.h <= 24) {
      // Plank: wood grain lines.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-hw + 8, -hh / 3); ctx.lineTo(hw - 8, -hh / 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-hw + 8, hh / 3); ctx.lineTo(hw - 8, hh / 3); ctx.stroke();
    } else if (!b.fixed) {
      // Crate: cross planks and corner bolts.
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hw, -hh); ctx.lineTo(-hw, hh); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath(); ctx.arc(sx * (hw - 8), sy * (hh - 8), 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Fixed stone: speckles.
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(-hw / 3, -hh / 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hw / 4, hh / 3, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawJoints(ctx, world) {
  for (const j of world.joints) {
    const pa = localToWorld(j.a, j.la.x, j.la.y);
    let pb;
    if (j.b) pb = localToWorld(j.b, j.lb.x, j.lb.y);
    else pb = { x: j.wx, y: j.wy };
    if (j.type === 'rope') {
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(pb.x, pb.y); ctx.lineTo(pa.x, pa.y); ctx.stroke();
    } else {
      // Axle pin: a small bolt at each end.
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#888';
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle || 0);
  ctx.fillStyle = COLORS.ghost;
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 2;
  if (ghost.kind === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, ghost.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    roundRect(ctx, -ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h, 5);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function render(ctx, world, ui) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawBackground(ctx);
  drawJoints(ctx, world);
  for (const b of world.bodies) drawBody(ctx, b);
  drawGhost(ctx, ui.ghost);
  // Erase hover highlight.
  if (ui.hoverBody && ui.tool === 'erase') {
    const b = ui.hoverBody;
    ctx.save();
    ctx.strokeStyle = '#e05252';
    ctx.lineWidth = 3;
    if (b.kind === 'circle') {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); ctx.stroke();
    } else {
      const corners = boxCorners(b);
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }
}
