// Tinkerworks — joints: the connections that hold a build together.
// A pin welds two anchor points together; a spring pulls them toward a rest
// length; a rope is a chain of short distance links. Every joint measures its
// strain, so the render can tint it and the joint can snap when overloaded.
let nextJointId = 1;

function worldPoint(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/** A pin: two anchor points (local to each body) held together. */
export class PinJoint {
  constructor(a, la, b, lb, opts = {}) {
    this.id = nextJointId++;
    this.kind = 'pin';
    this.a = a;
    this.b = b;
    this.la = la; // {x, y} local to A
    this.lb = lb; // {x, y} local to B
    this.breakForce = opts.breakForce ?? 9000; // strain above this snaps it
    this.strain = 0; // 0..1, how close to breaking (drives the stress tint)
    this.broken = false;
    this.isWeld = !!opts.isWeld;
  }

  solve() {
    if (this.broken) return;
    const pa = worldPoint(this.a, this.la.x, this.la.y);
    const pb = worldPoint(this.b, this.lb.x, this.lb.y);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy);
    // Strain tracks the worst gap seen, decaying slowly: a joint under load
    // stays visibly strained (and can snap) instead of reading zero after
    // the solver's last iteration closes the gap.
    this.strain = Math.max(this.strain * 0.92, Math.min(1, dist / 26));
    if (dist < 0.001) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const rAx = pa.x - this.a.x;
    const rAy = pa.y - this.a.y;
    const rBx = pb.x - this.b.x;
    const rBy = pb.y - this.b.y;
    const rnA = rAx * ny - rAy * nx;
    const rnB = rBx * ny - rBy * nx;
    const wA = this.a.invMass + this.a.invInertia * rnA * rnA;
    const wB = this.b.invMass + this.b.invInertia * rnB * rnB;
    const wSum = wA + wB;
    if (wSum === 0) return;
    // Clamp the correction like the contact solver does: a joint pulled
    // far apart closes over several iterations instead of spinning a body.
    const lambda = Math.min(dist, 4) / wSum;
    const dAngleA = rnA * lambda * this.a.invInertia;
    const dAngleB = rnB * lambda * this.b.invInertia;
    this.a.x += nx * lambda * this.a.invMass;
    this.a.y += ny * lambda * this.a.invMass;
    this.a.angle += Math.max(-0.05, Math.min(0.05, dAngleA));
    this.b.x -= nx * lambda * this.b.invMass;
    this.b.y -= ny * lambda * this.b.invMass;
    this.b.angle -= Math.max(-0.05, Math.min(0.05, dAngleB));
  }

  /** True when the joint's load passed its breaking point. */
  checkBreak() {
    if (this.broken) return false;
    if (this.strain > 0.98 && this.breakForce < 12000) {
      this.broken = true;
      return true;
    }
    return false;
  }

  midpoint() {
    const pa = worldPoint(this.a, this.la.x, this.la.y);
    const pb = worldPoint(this.b, this.lb.x, this.lb.y);
    return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  }
}

/** A spring: two anchors pulled toward a rest length, softly. */
export class SpringJoint {
  constructor(a, la, b, lb, restLength, stiffness = 0.35) {
    this.id = nextJointId++;
    this.kind = 'spring';
    this.a = a;
    this.b = b;
    this.la = la;
    this.lb = lb;
    this.restLength = restLength;
    this.stiffness = stiffness;
    this.strain = 0;
    this.broken = false;
  }

  solve() {
    if (this.broken) return;
    const pa = worldPoint(this.a, this.la.x, this.la.y);
    const pb = worldPoint(this.b, this.lb.x, this.lb.y);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return;
    const stretch = dist - this.restLength;
    this.strain = Math.min(1, Math.abs(stretch) / 60);
    const nx = dx / dist;
    const ny = dy / dist;
    const wSum = this.a.invMass + this.b.invMass;
    if (wSum === 0) return;
    const corr = stretch * this.stiffness * 0.5;
    this.a.x += nx * corr * (this.a.invMass / wSum);
    this.a.y += ny * corr * (this.a.invMass / wSum);
    this.b.x -= nx * corr * (this.b.invMass / wSum);
    this.b.y -= ny * corr * (this.b.invMass / wSum);
  }

  checkBreak() { return false; }
  midpoint() {
    const pa = worldPoint(this.a, this.la.x, this.la.y);
    const pb = worldPoint(this.b, this.lb.x, this.lb.y);
    return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  }
}

/**
 * Weld two bodies at a world point with two pins (a single pin would still
 * let them spin around the weld). Returns the joints created.
 */
export function weldBodies(a, b, wx, wy) {
  const joints = [];
  const toLocal = (body, x, y) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = x - body.x;
    const dy = y - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  // Two pins 14 px apart, perpendicular to the line between the centres.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = (-dy / len) * 7;
  const py = (dx / len) * 7;
  for (const [ox, oy] of [[px, py], [-px, -py]]) {
    joints.push(new PinJoint(a, toLocal(a, wx + ox, wy + oy), b, toLocal(b, wx + ox, wy + oy), { isWeld: true, breakForce: 9000 }));
  }
  return joints;
}
