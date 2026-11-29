// Tinkerworks — screenshot scenes: each ?shot= name stages a real scene by
// playing the actual rules forward from a fresh world for a fixed number of
// steps, so the frame is what a short game really looks like and the same
// seed always gives the same frame. The four shots together show built parts
// in motion, a structure mid-collapse, the toolbar, and a player's construction.
import { STEP } from './config.js';
import { PARTS } from './materials.js';
import { PinJoint } from './joints.js';

function part(id) { return PARTS.find((p) => p.id === id); }

function stepWorld(world, tracker, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.step(STEP);
    tracker.update(world);
  }
}

/** A plank-and-wheel cart: two wheels pinned to a beam at their axles. */
function buildCart(world, x, y) {
  // `y` is the ground line: wheels sit on it (centre y - r), the beam rides
  // 2 px clear of the wheel tops, so nothing spawns buried or overlapping.
  const beam = world.spawnPart(part('beam'), x, y - 70, 0);
  const wheelL = world.spawnPart(part('wheel'), x - 52, y - 30, 0);
  const wheelR = world.spawnPart(part('wheel'), x + 52, y - 30, 0);
  // One pin per axle: the wheel spins freely around the beam.
  for (const wheel of [wheelL, wheelR]) {
    world.joints.push(new PinJoint(
      beam, { x: wheel.x - beam.x, y: wheel.y - beam.y },
      wheel, { x: 0, y: 0 },
      { breakForce: 15000 },
    ));
  }
  return { beam, wheelL, wheelR };
}

/** Bridge the chasm with three beams, then roll the marble. */
function buildBridge(world) {
  // Beams lie flat with their tops flush with the banks (centre y 612, top
  // 604, ground 620), touching end to end — never overlapping, or the
  // solver spends the whole step pushing them apart instead of holding the
  // marble. The first beam starts well onto the left bank, under the
  // marble's spawn, so the marble lands on the bridge and rolls across.
  const beams = [];
  beams.push(world.spawnPart(part('beam'), 475, 612, 0));
  beams.push(world.spawnPart(part('beam'), 625, 612, 0));
  beams.push(world.spawnPart(part('beam'), 775, 612, 0));
  // Weld the beams to each other at the seams.
  world.weldAt(550, 612);
  world.weldAt(700, 612);
  return beams;
}

/** A crate tower, stacked by hand. */
function buildTower(world, x, baseY, levels) {
  const crates = [];
  for (let i = 0; i < levels; i++) {
    crates.push(world.spawnPart(part('crate'), x, baseY - 23 - i * 47, (i % 2) * 0.02));
  }
  return crates;
}

export function stageShot(name, world, tracker, toolbelt) {
  world.reset();
  tracker.reset(world);
  toolbelt.selectPart('beam');
  toolbelt.angle = 0;

  if (name === 'collapse') {
    // A tower of crates and beams, then a bomb at its base: the frame is
    // caught mid-collapse, shards and dust in the air.
    buildTower(world, 880, 620, 4);
    world.spawnPart(part('beam'), 880, 620 - 4 * 47 - 14, 0);
    world.spawnPart(part('ball'), 820, 420, 0);
    world.spawnPart(part('ball'), 940, 380, 0);
    stepWorld(world, tracker, 1.2);
    world.explode(880, 560);
    stepWorld(world, tracker, 0.75);
    toolbelt.selectTool('bomb');
    return { screen: 'play' };
  }

  if (name === 'bridge') {
    // The bridge challenge mid-crossing: the marble rolls over the beams
    // the player built, the gap dark below it.
    buildBridge(world);
    stepWorld(world, tracker, 0.8);
    const marble = tracker.ensureMarble(world);
    marble.px = marble.x - 3; // a gentle roll, not a cannon shot
    stepWorld(world, tracker, 0.45); // caught mid-gap, rolling on the beams
    toolbelt.selectPart('ball');
    return { screen: 'play' };
  }

  if (name === 'build') {
    // The workshop mid-build: a half-finished cart, a beam held by the grab
    // tool, crates stacked on the right bank, and the ghost of the next beam
    // where the cursor sits.
    const cart = buildCart(world, 420, 620);
    cart.wheelL.px = cart.wheelL.x - 2;
    cart.wheelR.px = cart.wheelR.x - 2;
    world.spawnPart(part('crate'), 950, 597, 0.1);
    world.spawnPart(part('crate'), 950, 550, -0.05);
    const held = world.spawnPart(part('beam'), 860, 420, 0.3);
    world.grabAt(held.x, held.y);
    world.moveGrab(860, 380);
    toolbelt.selectPart('beam');
    toolbelt.mouse.x = 640;
    toolbelt.mouse.y = 300;
    toolbelt.mouse.inside = true;
    stepWorld(world, tracker, 0.9);
    return { screen: 'play' };
  }

  // Cover: the whole workshop at once — bridge with the marble crossing,
  // a tower on the left bank, a cart rolling on the right, parts in motion.
  buildBridge(world);
  buildTower(world, 300, 620, 3);
  world.spawnPart(part('beam'), 300, 620 - 3 * 47 - 12, 0.04);
  const cart = buildCart(world, 980, 620);
  cart.beam.px = cart.beam.x - 3;
  cart.wheelL.px = cart.wheelL.x - 3;
  cart.wheelR.px = cart.wheelR.x - 3;
  const marble = tracker.ensureMarble(world);
  marble.px = marble.x - 3; // a gentle roll, not a cannon shot
  world.spawnPart(part('ball'), 180, 500, 0);
  stepWorld(world, tracker, 2.1); // long enough for the marble to finish crossing
  toolbelt.selectPart('beam');
  // The ghost beam hovers over the tower, as if placing its next level.
  toolbelt.mouse.x = 300;
  toolbelt.mouse.y = 440;
  toolbelt.mouse.inside = true;
  return { screen: 'play' };
}
