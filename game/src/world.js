// Tinkerworks — the world: every body and joint, the static ground (with its
// chasm), spawning, the bomb, the wind gust and the mouse grab. It owns the
// step: physics, joint breaking, impacts, and the score events they raise.
import { Body, stepBodies } from './physics.js';
import { PinJoint, SpringJoint, weldBodies } from './joints.js';
import { ParticleSystem } from './particles.js';
import { MATERIALS } from './materials.js';
import { GROUND_Y, CHASM, MAX_BODIES, TARGET, VIEW } from './config.js';

export class World {
  constructor(random) {
    this.random = random || Math.random;
    this.bodies = [];
    this.joints = [];
    this.particles = new ParticleSystem(this.random);
    this.time = 0;
    this.events = []; // {type, ...} drained by main.js for sounds + score
    this.wind = 0; // -1..1, current gust strength
    this.grab = null; // {body, lx, ly, mx, my} mouse spring
    this.buildStaticGround();
  }

  /** The ground: two static slabs with the chasm between them, plus walls. */
  buildStaticGround() {
    const slab = (x, y, hw, hh, label) => {
      const b = new Body({ shape: 'box', x, y, hw, hh, static: true, material: 'stone', density: 0, restitution: 0.1, friction: 0.8, label });
      this.bodies.push(b);
      return b;
    };
    // Left slab ends at the chasm, right slab starts after it.
    slab((CHASM.x0) / 2, GROUND_Y + 50, CHASM.x0 / 2, 50, 'ground-left');
    slab((CHASM.x1 + VIEW.width) / 2, GROUND_Y + 50, (VIEW.width - CHASM.x1) / 2, 50, 'ground-right');
    // A ledge under the chasm so dropped parts rest instead of falling forever.
    slab((CHASM.x0 + CHASM.x1) / 2, GROUND_Y + 170, (CHASM.x1 - CHASM.x0) / 2, 12, 'chasm-ledge');
    // Invisible walls at the screen edges.
    slab(-20, VIEW.height / 2, 20, VIEW.height / 2, 'wall-left');
    slab(VIEW.width + 20, VIEW.height / 2, 20, VIEW.height / 2, 'wall-right');
    // A ceiling so a wild launch stays in frame.
    slab(VIEW.width / 2, -60, VIEW.width / 2, 40, 'ceiling');
  }

  spawnPart(part, x, y, angle = 0) {
    const mat = MATERIALS[part.material];
    const opts = {
      x, y, angle, material: part.material, density: mat.density,
      restitution: mat.restitution, friction: mat.friction,
      label: part.id, playerBuilt: true, bornAt: this.time,
    };
    let body;
    if (part.shape === 'circle') body = new Body({ ...opts, shape: 'circle', r: part.r });
    else body = new Body({ ...opts, shape: 'box', hw: part.w / 2, hh: part.h / 2 });
    this.addBody(body);
    this.particles.dust(x, y, 0.6);
    this.events.push({ type: 'placed', x, y });
    return body;
  }

  /** A rope: a chain of small links hanging from (x, y), length segments. */
  spawnRope(x, y, segments = 6) {
    const mat = MATERIALS.rope;
    const links = [];
    let prev = null;
    for (let i = 0; i < segments; i++) {
      const link = new Body({
        shape: 'circle', x, y: y + 14 + i * 26, r: 6, material: 'rope',
        density: mat.density, restitution: 0, friction: 0.4, label: 'rope', playerBuilt: true, bornAt: this.time,
      });
      this.addBody(link);
      links.push(link);
      if (prev) {
        this.joints.push(new PinJoint(prev, { x: 0, y: 12 }, link, { x: 0, y: -12 }, { breakForce: 6000 }));
      } else {
        // The top link pins to the sky: a static anchor body.
        const anchor = new Body({ shape: 'circle', x, y, r: 2, static: true, material: 'rope', density: 0, restitution: 0, friction: 0, label: 'anchor' });
        this.bodies.push(anchor);
        this.joints.push(new PinJoint(anchor, { x: 0, y: 0 }, link, { x: 0, y: -12 }, { breakForce: 6000 }));
      }
      prev = link;
    }
    this.events.push({ type: 'placed', x, y });
    return links;
  }

  addBody(body) {
    const dynamics = this.bodies.filter((b) => !b.static);
    if (dynamics.length >= MAX_BODIES) {
      // Retire the oldest player-built body (and its joints) to stay in budget.
      const oldest = dynamics.filter((b) => b.playerBuilt).sort((a, b) => a.bornAt - b.bornAt)[0];
      if (oldest) this.removeBody(oldest);
    }
    this.bodies.push(body);
  }

  removeBody(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
    if (this.grab && this.grab.body === body) this.grab = null;
  }

  weldAt(x, y) {
    // Find the two bodies nearest the click that both contain it (or nearly).
    const near = this.bodies.filter((b) => !b.static && Math.hypot(b.x - x, b.y - y) < 120);
    if (near.length < 2) return null;
    near.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const [a, b] = near;
    const joints = weldBodies(a, b, x, y);
    this.joints.push(...joints);
    this.events.push({ type: 'welded', x, y });
    return joints;
  }

  explode(x, y) {
    const radius = 190;
    const power = 1400;
    for (const b of this.bodies) {
      if (b.static) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const f = (1 - dist / radius) * power * b.invMass;
      const nx = dx / dist;
      const ny = dy / dist - 0.35; // a little upward bias
      // Cap the kick so light parts fly, not teleport.
      const imp = Math.min(f * 0.016, 6);
      b.px -= nx * imp;
      b.py -= ny * imp;
      b.angVel += (this.random() - 0.5) * 6;
    }
    // The blast snaps weak welds nearby.
    for (const j of this.joints) {
      if (j.kind !== 'pin') continue;
      const m = j.midpoint();
      if (Math.hypot(m.x - x, m.y - y) < radius * 0.8) {
        j.broken = true;
        this.particles.shards(m.x, m.y, '#c98f4e');
      }
    }
    this.particles.sparks(x, y);
    this.particles.addShake(12);
    this.events.push({ type: 'bomb', x, y });
  }

  setWind(strength) { this.wind = strength; }

  /** The mouse grab: a soft spring between the cursor and a body point. */
  grabAt(x, y) {
    const body = [...this.bodies].reverse().find((b) => !b.static && b.contains(x, y));
    if (!body) return null;
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = x - body.x;
    const dy = y - body.y;
    this.grab = { body, lx: dx * c - dy * s, ly: dx * s + dy * c, mx: x, my: y };
    return body;
  }

  moveGrab(x, y) {
    if (this.grab) { this.grab.mx = x; this.grab.my = y; }
  }

  releaseGrab() { this.grab = null; }

  solveGrab() {
    const g = this.grab;
    if (!g) return;
    const c = Math.cos(g.body.angle);
    const s = Math.sin(g.body.angle);
    const px = g.body.x + g.lx * c - g.ly * s;
    const py = g.body.y + g.lx * s + g.ly * c;
    const dx = g.mx - px;
    const dy = g.my - py;
    // Pull the body toward the cursor; dragging the previous position along
    // keeps it from slingshotting when released.
    const k = 0.3;
    g.body.x += dx * k;
    g.body.y += dy * k;
    g.body.px += dx * k * 0.7;
    g.body.py += dy * k * 0.7;
  }

  solveJoints() {
    for (const j of this.joints) {
      if (!j.broken) j.solve();
    }
    this.solveGrab();
  }

  /** Static contacts: the ground slabs and walls are bodies too, so the
   *  solver handles them; this only keeps bodies out of the chasm walls. */
  applyStaticContacts() {
    // Bodies resting on the chasm ledge are fine; nothing extra to do.
  }

  step(dt) {
    this.time += dt;
    // Wind pushes every dynamic body sideways, stronger on light parts.
    if (this.wind !== 0) {
      for (const b of this.bodies) {
        if (b.static) continue;
        const push = this.wind * 900 * b.invMass * dt * dt;
        b.px -= push;
      }
    }
    stepBodies(
      this.bodies,
      () => this.solveJoints(),
      () => this.applyStaticContacts(),
      (a, b, contact, impact) => this.onImpact(a, b, contact, impact),
    );
    // Joint breaking: a weld under too much strain snaps with a crack.
    for (const j of this.joints) {
      if (j.broken) continue;
      if (j.checkBreak()) {
        const m = j.midpoint();
        this.particles.shards(m.x, m.y, '#c98f4e');
        this.particles.addShake(3);
        this.events.push({ type: 'snap', x: m.x, y: m.y });
      }
    }
    this.joints = this.joints.filter((j) => !j.broken || j.kind === 'spring');
    this.particles.step(dt);
    // Clean up bodies that fell out of the world (should not happen).
    for (const b of [...this.bodies]) {
      if (!b.static && b.y > VIEW.height + 400) this.removeBody(b);
    }
  }

  onImpact(a, b, contact, impact) {
    if (impact < 320) return;
    const strength = Math.min(2, impact / 900);
    this.particles.dust(contact.ax, contact.ay, strength);
    this.events.push({ type: 'impact', x: contact.ax, y: contact.ay, strength, a: a.label, b: b.label });
    if (impact > 900) this.particles.addShake(Math.min(6, impact / 300));
  }

  /** The marble the bridge challenge rolls: a glass ball on the left bank. */
  spawnMarble(x = 430, y = 560) {
    return this.spawnPart({ id: 'ball', shape: 'circle', r: 17, material: 'glass' }, x, y, 0);
  }

  reset() {
    this.bodies = [];
    this.joints = [];
    this.grab = null;
    this.wind = 0;
    this.time = 0;
    this.events = [];
    this.particles = new ParticleSystem(this.random);
    this.buildStaticGround();
  }
}
