// Tinkerworks — the physics engine, written from scratch: 2D rigid bodies
// (circles and oriented boxes), gravity, collision detection (circle-circle,
// circle-box, box-box by SAT), and a position-based solver with friction,
// restitution, stacking and collapse. No library: every line here is ours.
import { GRAVITY, SUBSTEPS, ITERATIONS, STEP } from './config.js';

let nextBodyId = 1;

/** A rigid body. Circles carry r; boxes carry hw/hh (half extents) and an angle. */
export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.shape = opts.shape; // 'circle' | 'box'
    this.x = opts.x;
    this.y = opts.y;
    this.px = opts.x; // previous position (PBD velocity lives in x - px)
    this.py = opts.y;
    this.angle = opts.angle || 0;
    this.pangle = this.angle;
    this.r = opts.r || 0;
    this.hw = opts.hw || 0;
    this.hh = opts.hh || 0;
    this.material = opts.material;
    this.density = opts.density;
    this.restitution = opts.restitution;
    this.friction = opts.friction;
    this.static = !!opts.static;
    this.label = opts.label || '';
    this.playerBuilt = !!opts.playerBuilt; // counts toward challenge progress
    this.bornAt = opts.bornAt || 0;
    // Mass and inertia from density * area; static bodies have infinite mass.
    const area = this.shape === 'circle' ? Math.PI * this.r * this.r : 4 * this.hw * this.hh;
    const mass = this.static ? 0 : Math.max(0.5, this.density * area);
    this.invMass = this.static ? 0 : 1 / mass;
    let inertia;
    if (this.shape === 'circle') inertia = 0.5 * mass * this.r * this.r;
    else inertia = (mass * (4 * this.hw * this.hw + 4 * this.hh * this.hh)) / 12;
    this.invInertia = this.static || inertia === 0 ? 0 : 1 / inertia;
    this.angVel = 0;
    this.sleeping = false;
  }

  // Velocity in px/s: px is the position one substep ago.
  get vx() { return (this.x - this.px) / (STEP / SUBSTEPS); }
  get vy() { return (this.y - this.py) / (STEP / SUBSTEPS); }
  speed() { return Math.hypot(this.x - this.px, this.y - this.py) / (STEP / SUBSTEPS); }

  /** The body's four corners in world space (boxes only). */
  corners() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const pts = [];
    for (const [lx, ly] of [[-this.hw, -this.hh], [this.hw, -this.hh], [this.hw, this.hh], [-this.hw, this.hh]]) {
      pts.push({ x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c });
    }
    return pts;
  }

  /** Highest point of the body (smallest y). */
  topY() {
    if (this.shape === 'circle') return this.y - this.r;
    return Math.min(...this.corners().map((p) => p.y));
  }

  /** Point-in-body test, used by the grab tool and clicks. */
  contains(px, py) {
    if (this.shape === 'circle') return Math.hypot(px - this.x, py - this.y) <= this.r;
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const dx = px - this.x;
    const dy = py - this.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    return Math.abs(lx) <= this.hw && Math.abs(ly) <= this.hh;
  }
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/**
 * Find contacts between two bodies. A contact is {ax, ay, nx, ny, depth}
 * where (ax, ay) is the contact point, (nx, ny) the normal from A to B.
 */
export function findContacts(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return circleBox(b, a, true);
  if (a.shape === 'box' && b.shape === 'circle') return circleBox(a, b, false);
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist === 0) return [];
  const nx = dx / dist;
  const ny = dy / dist;
  return [{ ax: a.x + nx * a.r, ay: a.y + ny * a.r, nx, ny, depth: min - dist }];
}

function circleBox(box, circle, flipped) {
  // Work in the box's local frame: clamp the circle centre to the box.
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = clamp(lx, -box.hw, box.hw);
  const cy = clamp(ly, -box.hh, box.hh);
  const ddx = lx - cx;
  const ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq >= circle.r * circle.r) return [];
  // Back to world space.
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (distSq > 1e-9) {
    const dist = Math.sqrt(distSq);
    nx = (ddx / dist) * wc - (ddy / dist) * ws;
    ny = (ddx / dist) * ws + (ddy / dist) * wc;
    depth = circle.r - dist;
    px = box.x + cx * wc - cy * ws;
    py = box.y + cx * ws + cy * wc;
  } else {
    // Circle centre inside the box: push out along the shallowest axis.
    const ox = box.hw - Math.abs(lx);
    const oy = box.hh - Math.abs(ly);
    if (ox < oy) {
      const sign = lx >= 0 ? 1 : -1;
      nx = sign * wc;
      ny = sign * ws;
      depth = circle.r + ox;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -sign * ws;
      ny = sign * wc;
      depth = circle.r + oy;
    }
    px = circle.x;
    py = circle.y;
  }
  if (flipped) { nx = -nx; ny = -ny; }
  return [{ ax: px, ay: py, nx, ny, depth }];
}

function projectBox(box, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of box.corners()) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return [min, max];
}

/** The two world-space vertices of a box face whose outward normal is `n`. */
function faceVertices(box, n) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  // Half extents along the normal and along the face tangent.
  const h = Math.abs(n.x * c + n.y * s) * box.hw + Math.abs(-n.x * s + n.y * c) * box.hh;
  const tx = -n.y;
  const ty = n.x;
  const w = Math.abs(tx * c + ty * s) * box.hw + Math.abs(-tx * s + ty * c) * box.hh;
  const cx = box.x + n.x * h;
  const cy = box.y + n.y * h;
  return [
    { x: cx - tx * w, y: cy - ty * w },
    { x: cx + tx * w, y: cy + ty * w },
  ];
}

/** The face of `box` whose outward normal faces `dir` most (smallest dot). */
function mostFacingFace(box, dir) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const normals = [
    { x: c, y: s },
    { x: -s, y: c },
    { x: -c, y: -s },
    { x: s, y: -c },
  ];
  let best = normals[0];
  let bestDot = Infinity;
  for (const n of normals) {
    const d = n.x * dir.x + n.y * dir.y;
    if (d < bestDot) { bestDot = d; best = n; }
  }
  return best;
}

/** Clip a segment to the strip |(p - origin).t| <= halfWidth. */
function clipSegment(p1, p2, origin, t, halfWidth) {
  const d1 = (p1.x - origin.x) * t.x + (p1.y - origin.y) * t.y;
  const d2 = (p2.x - origin.x) * t.x + (p2.y - origin.y) * t.y;
  const out = [];
  if (d1 <= halfWidth) out.push(p1);
  if (d2 <= halfWidth) out.push(p2);
  if (d1 * d2 < 0) {
    const f = d1 / (d1 - d2);
    out.push({ x: p1.x + (p2.x - p1.x) * f, y: p1.y + (p2.y - p1.y) * f });
  }
  return out;
}

/**
 * Box-box contacts by the Box2D-lite method: the least-penetrating face
 * axis picks a reference face, the incident face is clipped against it, and
 * each surviving vertex is a contact point on the real contact surface —
 * so a box resting flat gets two contacts under its corners and does not
 * rock or spin.
 */
function boxBox(a, b) {
  // SAT over both boxes' face axes; the least-penetrating axis is the normal.
  const axes = [];
  for (const box of [a, b]) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    axes.push({ x: c, y: s, fromA: box === a });
    axes.push({ x: -s, y: c, fromA: box === a });
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const [amin, amax] = projectBox(a, axis.x, axis.y);
    const [bmin, bmax] = projectBox(b, axis.x, axis.y);
    const overlap = Math.min(amax, bmax) - Math.max(amin, bmin);
    if (overlap <= 0) return [];
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Contact normal from A to B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Reference face: on the box that owns the axis, facing the other box.
  const ref = bestAxis.fromA ? a : b;
  const inc = bestAxis.fromA ? b : a;
  const refNormal = bestAxis.fromA ? { x: nx, y: ny } : { x: -nx, y: -ny };
  const t = { x: -refNormal.y, y: refNormal.x };
  const refVerts = faceVertices(ref, refNormal);
  const refCenter = { x: ref.x, y: ref.y };
  const halfWidth = Math.abs((refVerts[1].x - refVerts[0].x) * t.x + (refVerts[1].y - refVerts[0].y) * t.y) / 2;
  // Incident face: the face of the other box most facing the reference.
  const incNormal = mostFacingFace(inc, refNormal);
  const incVerts = faceVertices(inc, incNormal);
  // Clip the incident face to the reference face's width.
  let pts = clipSegment(incVerts[0], incVerts[1], refCenter, t, halfWidth);
  const tNeg = { x: -t.x, y: -t.y };
  pts = clipSegment(pts[0] || incVerts[0], pts[1] || incVerts[1], refCenter, tNeg, halfWidth);
  const contacts = [];
  for (const p of pts) {
    // Depth along the normal: how far the point sits behind the ref face.
    const sep = (p.x - refCenter.x) * refNormal.x + (p.y - refCenter.y) * refNormal.y;
    const refHalf = Math.abs(refNormal.x * Math.cos(ref.angle) + refNormal.y * Math.sin(ref.angle)) * ref.hw
      + Math.abs(-refNormal.x * Math.sin(ref.angle) + refNormal.y * Math.cos(ref.angle)) * ref.hh;
    const d = refHalf - sep;
    if (d > -0.5) contacts.push({ ax: p.x, ay: p.y, nx, ny, depth: Math.max(0, d) });
  }
  if (contacts.length === 0) {
    // Fallback: the incident face's deepest vertex.
    let deepest = incVerts[0];
    let deepestSep = Infinity;
    for (const p of incVerts) {
      const sep = (p.x - refCenter.x) * refNormal.x + (p.y - refCenter.y) * refNormal.y;
      if (sep < deepestSep) { deepestSep = sep; deepest = p; }
    }
    contacts.push({ ax: deepest.x, ay: deepest.y, nx, ny, depth: bestDepth });
  }
  return contacts;
}

/** Apply a positional correction for one contact, with friction and bounce.
 *  `applyFriction` is true only on the first iteration of a substep: friction
 *  is a once-per-substep effect, or 48 applications a step would eat every
 *  rolling marble's speed in a single frame. */
function solveContact(a, b, contact, dt, applyFriction) {
  const { ax, ay, nx, ny, depth } = contact;
  // Lever arms from each centre to the contact point, and their cross with
  // the normal: how much rotating the body moves the contact along the normal.
  const rAx = ax - a.x;
  const rAy = ay - a.y;
  const rBx = ax - b.x;
  const rBy = ay - b.y;
  const rnA = rAx * ny - rAy * nx;
  const rnB = rBx * ny - rBy * nx;
  const wA = a.invMass + a.invInertia * rnA * rnA;
  const wB = b.invMass + b.invInertia * rnB * rnB;
  const wSum = wA + wB;
  if (wSum === 0) return 0;
  // Positional push-out along the normal, split by effective mass, with
  // rotation so a box landing on a corner tips instead of sliding flat.
  const corr = Math.max(0, depth - 0.2) * 0.8;
  // Clamp the correction: a deep overlap resolves over several iterations
  // instead of exploding the bodies apart in one.
  let lambda = Math.min(corr, 4) / wSum;
  // Safety net: a body is corrected at most its motion this substep plus a
  // little — so a part spawned buried in the ground rises out gently instead
  // of turning the correction into launch velocity.
  const effA = lambda * wA;
  const effB = lambda * wB;
  const scale = Math.min(
    1,
    Math.max(0, (a._cap ?? 8) - (a._used ?? 0)) / Math.max(effA, 1e-9),
    Math.max(0, (b._cap ?? 8) - (b._used ?? 0)) / Math.max(effB, 1e-9),
  );
  lambda *= scale;
  a._used = (a._used ?? 0) + effA * scale;
  b._used = (b._used ?? 0) + effB * scale;
  const dAngleA = rnA * lambda * a.invInertia;
  const dAngleB = rnB * lambda * b.invInertia;
  a.x -= nx * lambda * a.invMass;
  a.y -= ny * lambda * a.invMass;
  a.angle -= Math.max(-0.05, Math.min(0.05, dAngleA));
  b.x += nx * lambda * b.invMass;
  b.y += ny * lambda * b.invMass;
  b.angle += Math.max(-0.05, Math.min(0.05, dAngleB));
  // Friction: damp the tangential relative velocity at the contact, once per
  // substep. The Coulomb limit keeps it from reversing the slide, so a glass
  // marble keeps rolling while a sliding crate still stops. The velocity is
  // the CONTACT POINT's — centre velocity plus the spin at the contact —
  // so a marble already rolling without slipping (contact point still)
  // feels almost no drag, instead of being treated as sliding.
  if (applyFriction) {
    const rotAx = -a.angVel * dt * rAy;
    const rotAy = a.angVel * dt * rAx;
    const rotBx = -b.angVel * dt * rBy;
    const rotBy = b.angVel * dt * rBx;
    const rvx = (b.x - b.px + rotBx) - (a.x - a.px + rotAx);
    const rvy = (b.y - b.py + rotBy) - (a.y - a.py + rotAy);
    const vn = rvx * nx + rvy * ny;
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const rtA = rAx * ty - rAy * tx;
    const rtB = rBx * ty - rBy * tx;
    const wTA = a.invMass + a.invInertia * rtA * rtA;
    const wTB = b.invMass + b.invInertia * rtB * rtB;
    const wTSum = wTA + wTB;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = clamp(-vt * 0.25, -mu * Math.abs(vn) - 0.05, mu * Math.abs(vn) + 0.05);
    const lamT = jt / Math.max(wTSum, 1e-9);
    a.x -= tx * lamT * a.invMass;
    a.y -= ty * lamT * a.invMass;
    a.angle -= rtA * lamT * a.invInertia;
    b.x += tx * lamT * b.invMass;
    b.y += ty * lamT * b.invMass;
    b.angle += rtB * lamT * b.invInertia;
  }
  // Restitution: a bounce off a hard hit, read from the approach speed.
  const rvx2 = (b.x - b.px) - (a.x - a.px);
  const rvy2 = (b.y - b.py) - (a.y - a.py);
  const impact = -(rvx2 * nx + rvy2 * ny) / dt;
  if (impact > 220) {
    const e = Math.min(a.restitution, b.restitution);
    const bounce = Math.min(impact * e * dt * 0.25, 6);
    a.x -= nx * bounce * a.invMass / wSum;
    a.y -= ny * bounce * a.invMass / wSum;
    b.x += nx * bounce * b.invMass / wSum;
    b.y += ny * bounce * b.invMass / wSum;
  }
  return impact;
}

/**
 * Advance the world one fixed step. `solveJoints` and `applyStaticContacts`
 * are callbacks the world supplies; impacts are reported to `onImpact`.
 */
export function stepBodies(bodies, solveJoints, applyStaticContacts, onImpact) {
  const dt = STEP / SUBSTEPS;
  // A body never moves more than this per substep: it caps speed and stops
  // fast bodies tunnelling through thin parts.
  const MAX_STEP_MOVE = 12;
  for (let sub = 0; sub < SUBSTEPS; sub++) {
    for (const b of bodies) {
      if (b.static) continue;
      // Integrate: gravity, then move by the velocity PBD keeps in x - px.
      let vx = (b.x - b.px) * 0.999;
      let vy = (b.y - b.py) * 0.999 + GRAVITY * dt * dt;
      vx = Math.max(-MAX_STEP_MOVE, Math.min(MAX_STEP_MOVE, vx));
      vy = Math.max(-MAX_STEP_MOVE, Math.min(MAX_STEP_MOVE, vy));
      // How far this body may be corrected by contacts this substep: its
      // own motion plus a little — see solveContact's safety net.
      b._cap = Math.max(2, Math.hypot(vx, vy) * 1.5 + 1);
      b._used = 0;
      b.px = b.x;
      b.py = b.y;
      b.x += vx;
      b.y += vy;
      // Angular velocity with a little damping.
      const av = b.angVel * 0.999;
      b.pangle = b.angle;
      b.angle += av * dt;
      b.angVel = av;
    }
    // Constraints: joints first, then contacts, several rounds each.
    for (let it = 0; it < ITERATIONS; it++) {
      solveJoints();
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          if (a.static && b.static) continue;
          // Cheap broad phase: bounding circles.
          const ra = a.shape === 'circle' ? a.r : Math.hypot(a.hw, a.hh);
          const rb = b.shape === 'circle' ? b.r : Math.hypot(b.hw, b.hh);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
          for (const contact of findContacts(a, b)) {
            const impact = solveContact(a, b, contact, dt, it === 0);
            if (impact > 260 && onImpact) onImpact(a, b, contact, impact);
          }
        }
      }
      applyStaticContacts();
    }
    // Re-derive angular velocity from the angle change, bounded: a
    // constraint's correction must never become runaway spin. No extra
    // damping here — the friction at the contact is what spins a rolling
    // marble up to speed, and damping the re-derived spin would cap it
    // far below rolling speed and make every marble slide to a stop.
    for (const b of bodies) {
      if (b.static) continue;
      const raw = (b.angle - b.pangle) / dt;
      b.angVel = Math.max(-40, Math.min(40, raw));
    }
  }
}
