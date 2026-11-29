// Tinkerworks — particles and screen shake: dust on impacts, shards when a
// joint snaps, sparks from a bomb, and the little jolt that sells weight.
export class ParticleSystem {
  constructor(random) {
    this.particles = [];
    this.random = random || Math.random;
    this.shake = 0;
  }

  add(x, y, opts = {}) {
    const count = opts.count ?? 8;
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = (opts.speed ?? 120) * (0.4 + this.random() * 0.9);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed + (opts.vx ?? 0),
        vy: Math.sin(angle) * speed + (opts.vy ?? 0) - (opts.up ?? 40),
        life: 0,
        maxLife: (opts.life ?? 0.6) * (0.6 + this.random() * 0.8),
        size: (opts.size ?? 3) * (0.6 + this.random() * 0.8),
        color: opts.color || '#c9a06a',
        gravity: opts.gravity ?? 900,
        shrink: opts.shrink ?? true,
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  dust(x, y, strength = 1) {
    this.add(x, y, { count: Math.round(6 * strength), speed: 60 * strength, color: '#b99b72', life: 0.5, size: 2.5, up: 10, gravity: 300 });
  }

  shards(x, y, color) {
    this.add(x, y, { count: 14, speed: 220, color, life: 0.8, size: 4, up: 90, gravity: 1400 });
  }

  sparks(x, y) {
    this.add(x, y, { count: 26, speed: 380, color: '#ffb02e', life: 0.5, size: 3, up: 60, gravity: 500 });
    this.add(x, y, { count: 12, speed: 200, color: '#ff5a2e', life: 0.7, size: 4.5, up: 40, gravity: 500 });
  }

  windStreaks(x, y, dir) {
    this.add(x, y, { count: 3, speed: 60, color: 'rgba(255,255,255,0.7)', life: 0.4, size: 2, vx: dir * 260, vy: 0, gravity: 0, shrink: false });
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  step(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    this.shake = Math.max(0, this.shake - dt * 26);
  }

  offset() {
    if (this.shake <= 0.1) return { x: 0, y: 0 };
    return {
      x: (this.random() - 0.5) * this.shake,
      y: (this.random() - 0.5) * this.shake,
    };
  }
}
