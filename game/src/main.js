// TumbleYard — game loop, scenes, toolbar wiring, scoring and demo shots.
import { COLORS, FIXED_DT, GROUND_Y, PRESETS, TOOLS, VIEW_H, VIEW_W } from './config.js';
import { createInput, canvasPos, inputKey, inputMouseDown, inputMouseMove, inputMouseUp, inputWheel } from './input.js';
import { presetBridge, presetDomino, presetPyramid, presetTower, presetWrecker, spawnCar } from './parts.js';
import { createWorld, makeBody, worldAdd, worldClear, worldStep, worldTopHeight } from './physics.js';
import { render } from './render.js';
import { PX_PER_M } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = createWorld(GROUND_Y);
const input = createInput();

let paused = false;
let gravityFlipped = false;
let started = false; // title screen dismissed
let shotMode = null;
let elapsed = 0;

const hudParts = document.getElementById('hud-parts');
const hudHeight = document.getElementById('hud-height');
const hudStatus = document.getElementById('hud-status');
const titleCard = document.getElementById('title-card');
const toolbar = document.getElementById('toolbar');
const presetBar = document.getElementById('presets');

function buildToolbar() {
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = t.id;
    btn.title = t.hint + '  (key ' + t.key + ')';
    btn.textContent = t.key + ' · ' + t.name;
    btn.addEventListener('click', () => setTool(t.id));
    toolbar.appendChild(btn);
  }
  const pauseBtn = document.createElement('button');
  pauseBtn.className = 'tool action';
  pauseBtn.id = 'btn-pause';
  pauseBtn.textContent = '⏸ Pause';
  pauseBtn.addEventListener('click', togglePause);
  toolbar.appendChild(pauseBtn);
  const clearBtn = document.createElement('button');
  clearBtn.className = 'tool action';
  clearBtn.textContent = '✕ Clear';
  clearBtn.addEventListener('click', () => { worldClear(world); updateHud('Cleared. Build something!'); });
  toolbar.appendChild(clearBtn);
  const gravBtn = document.createElement('button');
  gravBtn.className = 'tool action';
  gravBtn.textContent = '⇅ Gravity';
  gravBtn.addEventListener('click', flipGravity);
  toolbar.appendChild(gravBtn);
  for (const p of PRESETS) {
    const btn = document.createElement('button');
    btn.className = 'preset';
    btn.textContent = '+ ' + p.name;
    btn.addEventListener('click', () => runPreset(p.id));
    presetBar.appendChild(btn);
  }
}

function setTool(id) {
  input.tool = id;
  input.ropeFrom = null;
  for (const btn of toolbar.querySelectorAll('.tool[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
  const tool = TOOLS.find((t) => t.id === id);
  updateHud(tool ? tool.name + ': ' + tool.hint : '');
}

function togglePause() {
  paused = !paused;
  const btn = document.getElementById('btn-pause');
  if (btn) btn.textContent = paused ? '▶ Play' : '⏸ Pause';
  updateHud(paused ? 'Paused — press Space to resume.' : 'Running.');
}

function flipGravity() {
  gravityFlipped = !gravityFlipped;
  world.gravity = gravityFlipped ? -1400 : 1400;
  updateHud(gravityFlipped ? 'Gravity flipped — everything falls up!' : 'Gravity back to normal.');
}

function runPreset(id) {
  if (id === 'tower') presetTower(world, 640);
  else if (id === 'pyramid') presetPyramid(world, 640);
  else if (id === 'bridge') presetBridge(world);
  else if (id === 'car') spawnCar(world, 320, GROUND_Y - 120);
  else if (id === 'domino') presetDomino(world);
  else if (id === 'wrecker') presetWrecker(world);
  updateHud('Built: ' + id + '.');
}

function updateHud(msg) {
  if (msg !== undefined) hudStatus.textContent = msg;
  hudParts.textContent = 'Parts: ' + world.bodies.filter((b) => !b.ground).length;
  hudHeight.textContent = 'Highest: ' + worldTopHeight(world, PX_PER_M).toFixed(1) + ' m';
}

function startGame() {
  if (started) return;
  started = true;
  titleCard.style.display = 'none';
  updateHud('Build with the toolbar — drag parts with Grab.');
}

// --- scenes --------------------------------------------------------------------

function sceneTitle() {
  presetTower(world, 420);
  presetPyramid(world, 950);
  spawnCar(world, 700, GROUND_Y - 60);
}

function sceneBuild() {
  // A bridge half-built: pillars, three deck planks pinned, a car waiting.
  presetBridge(world);
}

function sceneCollapse() {
  presetWrecker(world);
  // Let the ball swing and smash: run the sim forward before the shot.
  for (let i = 0; i < 150; i++) worldStep(world, FIXED_DT);
}

function sceneFlight() {
  // A ramp and a car launched off it, frozen mid-flight.
  const ramp = worldAddRamp();
  void ramp;
  const car = spawnCar(world, 380, GROUND_Y - 260);
  car.chassis.vx = 620;
  car.chassis.vy = -260;
  car.w1.vx = 620; car.w1.vy = -260;
  car.w2.vx = 620; car.w2.vy = -260;
  // Frozen near the top of the arc (25 steps), so the car reads as
  // mid-flight rather than already landing.
  for (let i = 0; i < 25; i++) worldStep(world, FIXED_DT);
}

function worldAddRamp() {
  // A static wedge made of two stacked boxes, angled like a ramp.
  const r1 = worldAdd(world, makeBody('box', { x: 300, y: GROUND_Y - 40, w: 260, h: 80, angle: -0.28, color: '#8d97a3', fixed: true }));
  const r2 = worldAdd(world, makeBody('box', { x: 170, y: GROUND_Y - 12, w: 120, h: 24, angle: -0.28, color: '#8d97a3', fixed: true }));
  return [r1, r2];
}

// --- boot ----------------------------------------------------------------------

function boot() {
  buildToolbar();
  setTool('grab');
  const params = new URLSearchParams(location.search);
  shotMode = params.get('shot');
  if (shotMode === 'title') { sceneTitle(); started = true; titleCard.style.display = 'none'; }
  else if (shotMode === 'build') { sceneBuild(); started = true; titleCard.style.display = 'none'; }
  else if (shotMode === 'collapse') { sceneCollapse(); started = true; titleCard.style.display = 'none'; paused = true; }
  else if (shotMode === 'flight') { sceneFlight(); started = true; titleCard.style.display = 'none'; paused = true; }
  else { sceneTitle(); }

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(canvas, e.clientX, e.clientY);
    inputMouseMove(world, input, p.x, p.y);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (!started) { startGame(); return; }
    const p = canvasPos(canvas, e.clientX, e.clientY);
    inputMouseDown(world, input, p.x, p.y);
  });
  window.addEventListener('mouseup', () => inputMouseUp(world, input));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); inputWheel(input, e.deltaY); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); if (started) togglePause(); return; }
    const rest = inputKey(input, e.key);
    if (!started) { startGame(); return; }
    if (rest === 'c' || rest === 'C') { worldClear(world); updateHud('Cleared. Build something!'); }
    else if (rest === 'r' || rest === 'R') { worldClear(world); sceneTitle(); updateHud('Scene reset.'); }
    else if (rest === 'g' || rest === 'G') flipGravity();
    else if (rest) setTool(input.tool);
  });
  titleCard.addEventListener('click', startGame);

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused && started) {
      acc += dt;
      while (acc >= FIXED_DT) { worldStep(world, FIXED_DT); acc -= FIXED_DT; }
      elapsed += dt;
    }
    render(ctx, world, input);
    updateHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  updateHud('Welcome to TumbleYard — click to start building.');
}

boot();
