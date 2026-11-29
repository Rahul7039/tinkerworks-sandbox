// Tinkerworks — the goals beyond free play: three challenges with a visible
// score panel. Each one watches the world and fires once, with points.
import { CHASM, GROUND_Y, HEIGHT_LINE_Y, TARGET } from './config.js';

export class ChallengeTracker {
  constructor() {
    this.score = 0;
    this.partsUsed = 0;
    this.challenges = [
      {
        id: 'bridge',
        title: 'Bridge the Gap',
        hint: 'Span the chasm, then roll the marble across',
        done: false,
        points: 100,
        check: (world) => this.checkBridge(world),
      },
      {
        id: 'tower',
        title: 'Tower to the Sky',
        hint: 'Stack parts above the dashed line',
        done: false,
        points: 100,
        check: (world) => this.checkTower(world),
      },
      {
        id: 'bullseye',
        title: 'Bullseye Drop',
        hint: 'Land a crate on the golden pad',
        done: false,
        points: 100,
        check: (world) => this.checkBullseye(world),
      },
    ];
    this.marble = null; // the bridge challenge's ball
    this.bridgeSupported = false; // the marble rolled on a player-built part over the chasm
    this.towerHold = 0; // seconds the tower has held above the line
    this.lastEvent = null; // {title, points} for the toast
  }

  /** The marble the player rolls across their bridge. */
  ensureMarble(world) {
    if (this.marble && world.bodies.includes(this.marble)) return this.marble;
    this.marble = world.spawnMarble(470, 560);
    return this.marble;
  }

  checkBridge(world) {
    const m = this.ensureMarble(world);
    // The marble crossed when it is past the chasm, near the ground, and
    // rolling — not blasted across at bomb speed — and it rolled on a part
    // the player built, not over thin air.
    return this.bridgeSupported && m.x > CHASM.x1 + 30 && m.y > GROUND_Y - 120 && m.y < GROUND_Y + 40 && Math.abs(m.vx) < 700;
  }

  checkTower(world) {
    // Any player-built body whose top crosses the height line, held a second.
    let above = false;
    for (const b of world.bodies) {
      if (!b.static && b.playerBuilt && b.topY() < HEIGHT_LINE_Y) { above = true; break; }
    }
    if (above) {
      this.towerHold += 1 / 60;
      return this.towerHold > 1;
    }
    this.towerHold = Math.max(0, this.towerHold - 1 / 30);
    return false;
  }

  checkBullseye(world) {
    for (const b of world.bodies) {
      if (b.static || b.label !== 'crate') continue;
      const dx = b.x - TARGET.x;
      const dy = b.y - (TARGET.y - 20);
      if (Math.hypot(dx, dy) < TARGET.r && Math.abs(b.vy) < 60) return true;
    }
    return false;
  }

  update(world) {
    // Did the marble roll on a player-built part while it was over the chasm?
    const m = this.marble;
    if (m && world.bodies.includes(m) && m.x > CHASM.x0 && m.x < CHASM.x1 && !this.challenges[0].done) {
      for (const b of world.bodies) {
        if (b !== m && b.playerBuilt && Math.hypot(b.x - m.x, b.y - m.y) < 55) { this.bridgeSupported = true; break; }
      }
    }
    for (const c of this.challenges) {
      if (c.done) continue;
      if (c.check(world)) {
        c.done = true;
        this.score += c.points;
        this.lastEvent = { title: `${c.title} — complete!`, points: c.points };
        world.events.push({ type: 'challenge', title: c.title, points: c.points });
      }
    }
  }

  get doneCount() { return this.challenges.filter((c) => c.done).length; }

  reset(world) {
    this.score = 0;
    this.partsUsed = 0;
    this.marble = null;
    this.bridgeSupported = false;
    this.towerHold = 0;
    this.lastEvent = null;
    for (const c of this.challenges) c.done = false;
  }
}
