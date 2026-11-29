// Tinkerworks — main: wires the world, the renderer, the tools and the
// sounds into a playable game. Fixed-timestep loop, HUD updates, the
// deterministic ?shot= scenes for screenshots, and a ?selftest=1 hook the
// maker runs in headless Chrome to prove the game actually plays.
import { VIEW, STEP } from './config.js';
import { mulberry32 } from './rng.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Toolbelt, TOOLS } from './tools.js';
import { PARTS } from './materials.js';
import { ChallengeTracker } from './challenges.js';
import { SoundBank } from './audio.js';
import { InputHandler } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');
const selfTest = params.get('selftest') === '1';
const random = mulberry32(seed);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const world = new World(random);
const tracker = new ChallengeTracker();
const toolbelt = new Toolbelt(world);
const renderer = new Renderer(canvas);
const sounds = new SoundBank();

let paused = false;
let toastTimer = null;

const scoreEl = document.getElementById('score');
const challengeEls = [...document.querySelectorAll('.challenge')];
const toastEl = document.getElementById('toast');
const helpEl = document.getElementById('help');
const pausedEl = document.getElementById('paused');

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

function updateHud() {
  scoreEl.textContent = String(tracker.score);
  const doneEl = document.getElementById('done-count');
  if (doneEl) doneEl.textContent = `${tracker.doneCount}/3`;
  tracker.challenges.forEach((c, i) => {
    const el = challengeEls[i];
    if (!el) return;
    el.classList.toggle('done', c.done);
    el.querySelector('.challenge-state').textContent = c.done ? `✓ +${c.points}` : '···';
  });
  for (const btn of document.querySelectorAll('[data-part]')) {
    btn.classList.toggle('active', !toolbelt.selectedTool && toolbelt.selectedPart.id === btn.dataset.part);
  }
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', !!toolbelt.selectedTool && toolbelt.selectedTool.id === btn.dataset.tool);
  }
  pausedEl.classList.toggle('show', paused && !shotName);
}

function buildToolbar() {
  const partsEl = document.getElementById('parts');
  for (const part of PARTS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.part = part.id;
    btn.title = `${part.label} (key ${part.key})`;
    btn.innerHTML = `<span class="tool-key">${part.key}</span><span class="tool-name">${part.label}</span>`;
    btn.addEventListener('click', () => {
      sounds.unlock();
      toolbelt.selectPart(part.id);
      updateHud();
    });
    partsEl.appendChild(btn);
  }
  const toolsEl = document.getElementById('tools');
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.label} (key ${tool.key}) — ${tool.hint}`;
    btn.innerHTML = `<span class="tool-key">${tool.key.toUpperCase()}</span><span class="tool-name">${tool.label}</span>`;
    btn.addEventListener('click', () => {
      sounds.unlock();
      toolbelt.selectTool(tool.id);
      updateHud();
    });
    toolsEl.appendChild(btn);
  }
  document.getElementById('btn-pause').addEventListener('click', () => { paused = !paused; updateHud(); });
  document.getElementById('btn-clear').addEventListener('click', clearWorld);
  document.getElementById('btn-mute').addEventListener('click', (e) => {
    const muted = sounds.toggleMute();
    e.currentTarget.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  });
  document.getElementById('btn-help').addEventListener('click', () => helpEl.classList.toggle('show'));
  document.getElementById('help-close').addEventListener('click', () => helpEl.classList.remove('show'));
}

function clearWorld() {
  world.reset();
  tracker.reset(world);
  tracker.ensureMarble(world);
  updateHud();
}

/** Sounds and score toasts for the events the world raised this step. */
function drainEvents() {
  for (const ev of world.events) {
    if (ev.type === 'impact') sounds.thud(ev.strength);
    else if (ev.type === 'snap') sounds.snap();
    else if (ev.type === 'bomb') sounds.boom();
    else if (ev.type === 'placed' || ev.type === 'welded') sounds.pop();
    else if (ev.type === 'challenge') {
      sounds.chime();
      showToast(`${ev.title}  +${ev.points} pts`);
    }
  }
  world.events.length = 0;
  // A joint screaming under load creaks.
  for (const j of world.joints) {
    if (!j.broken && j.strain > 0.85 && Math.random() < 0.05) { sounds.creak(); break; }
  }
}

const input = new InputHandler(canvas, toolbelt, world, {
  onGesture: () => sounds.unlock(),
  onAction: (result) => {
    if (result === 'placed' || result === 'welded') updateHud();
  },
  onPause: () => { paused = !paused; updateHud(); },
  onClear: clearWorld,
  onMute: () => sounds.toggleMute(),
  onHelp: () => helpEl.classList.toggle('show'),
});

buildToolbar();
tracker.ensureMarble(world);
updateHud();

// A staged screenshot scene: freeze the frame exactly as staged, so the
// capture is the same every time.
if (shotName) {
  stageShot(shotName, world, tracker, toolbelt);
  paused = true;
  updateHud();
  renderer.draw(world, tracker, toolbelt);
  drainEvents();
  updateHud();
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += dt;
      while (acc >= STEP) {
        world.step(STEP);
        tracker.update(world);
        acc -= STEP;
      }
      drainEvents();
      updateHud();
    }
    renderer.draw(world, tracker, toolbelt);
  }
  requestAnimationFrame(frame);
}

/**
 * Headless play-test (?selftest=1): drives the real game code — place,
 * weld, bomb, and a full challenge — and writes the results into #selftest
 * so the maker can read them from the DOM.
 */
if (selfTest) {
  const results = { ok: true, checks: {} };
  const check = (name, cond, extra = {}) => {
    results.checks[name] = { pass: !!cond, ...extra };
    if (!cond) results.ok = false;
  };
  try {
    // Bridge FIRST, in a clean world: span the chasm, roll the marble across.
    // Beams lie flat with their tops flush with the banks, touching end to
    // end — never overlapping. The first beam starts well onto the left
    // bank, under the marble's spawn, so the marble lands on the bridge.
    world.spawnPart(PARTS[0], 475, 612, 0);
    world.spawnPart(PARTS[0], 625, 612, 0);
    world.spawnPart(PARTS[0], 775, 612, 0);
    world.weldAt(550, 612);
    world.weldAt(700, 612);
    for (let i = 0; i < 60; i++) { world.step(STEP); tracker.update(world); }
    const marble = tracker.ensureMarble(world);
    marble.px = marble.x - 3; // a gentle roll, not a cannon shot
    for (let i = 0; i < 360 && !tracker.challenges[0].done; i++) { world.step(STEP); tracker.update(world); }
    check('bridgeChallenge', tracker.challenges[0].done, { marbleX: Math.round(marble.x), marbleY: Math.round(marble.y) });
    // Place parts and let them settle (spawns never overlap).
    const beam = world.spawnPart(PARTS[0], 300, 560, 0);
    const crateA = world.spawnPart(PARTS[5], 300, 500, 0);
    const crateB = world.spawnPart(PARTS[5], 430, 560, 0);
    for (let i = 0; i < 120; i++) { world.step(STEP); tracker.update(world); }
    check('partsSettle', crateA.y > 540 && crateA.y < 620, { crateY: Math.round(crateA.y) });
    check('beamFallsToGround', beam.y > 540, { beamY: Math.round(beam.y) });
    // Weld two crates, then bomb them apart.
    const before = world.joints.length;
    world.weldAt(300, 595);
    check('weldCreatesJoints', world.joints.length > before, { joints: world.joints.length });
    // Bomb: a lone ball on open ground, blasted from the side.
    const bombBall = world.spawnPart(PARTS[4], 950, 500, 0);
    for (let i = 0; i < 60; i++) { world.step(STEP); tracker.update(world); }
    const bx = bombBall.x;
    const by = bombBall.y;
    world.explode(bx - 80, by - 20); // blast from the side, so it shoves the ball
    for (let i = 0; i < 60; i++) { world.step(STEP); tracker.update(world); }
    check('bombMovesParts', Math.hypot(bombBall.x - bx, bombBall.y - by) > 20, { moved: Math.round(Math.hypot(bombBall.x - bx, bombBall.y - by)) });
    // Bullseye: drop a crate straight onto the target pad.
    const target = world.spawnPart(PARTS[5], 1060, 300, 0);
    for (let i = 0; i < 240 && !tracker.challenges[2].done; i++) { world.step(STEP); tracker.update(world); }
    check('bullseyeChallenge', tracker.challenges[2].done, { targetY: Math.round(target.y) });
    results.score = tracker.score;
    results.bodies = world.bodies.filter((b) => !b.static).length;
  } catch (err) {
    results.ok = false;
    results.error = String(err && err.message ? err.message : err);
  }
  document.getElementById('selftest').textContent = JSON.stringify(results);
  document.title = 'SELFTEST-DONE';
}
