// Tinkerworks — the renderer: draws the sky, hills and ground, every body
// with its material's texture, joints tinted by strain, particles, the height
// line, the target pad, and the placement ghost. Canvas 2D, nothing else.
import { VIEW, COLORS, CHASM, GROUND_Y, HEIGHT_LINE_Y, TARGET } from './config.js';
import { MATERIALS } from './materials.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 90, s: 1.1 },
      { x: 480, y: 60, s: 0.8 },
      { x: 820, y: 110, s: 1.3 },
      { x: 1120, y: 70, s: 0.9 },
    ];
    this.hills = this.makeHills();
  }

  makeHills() {
    // Two gentle sine ridges, far and near, so the backdrop feels built.
    const far = [];
    const near = [];
    for (let x = 0; x <= VIEW.width; x += 20) {
      far.push({ x, y: GROUND_Y - 40 - Math.sin(x * 0.008) * 26 - Math.sin(x * 0.021) * 10 });
      near.push({ x, y: GROUND_Y - 14 - Math.sin(x * 0.011 + 2) * 18 });
    }
    return { far, near };
  }

  resize(scale) {
    this.canvas.width = VIEW.width * scale;
    this.canvas.height = VIEW.height * scale;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  drawBackdrop(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);
    // Sun with a soft halo.
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1080, 96, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(1080, 96, 40, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift slowly with time.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (const p of this.hills.far) ctx.lineTo(p.x, p.y);
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (const p of this.hills.near) ctx.lineTo(p.x, p.y);
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx) {
    // Left and right slabs, grass on top, the chasm a dark drop between them.
    ctx.fillStyle = COLORS.groundFill;
    ctx.fillRect(0, GROUND_Y, CHASM.x0, VIEW.height - GROUND_Y);
    ctx.fillRect(CHASM.x1, GROUND_Y, VIEW.width - CHASM.x1, VIEW.height - GROUND_Y);
    ctx.fillStyle = COLORS.chasmDark;
    ctx.fillRect(CHASM.x0, GROUND_Y, CHASM.x1 - CHASM.x0, VIEW.height - GROUND_Y);
    // Chasm ledge, faintly visible in the dark.
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(CHASM.x0, GROUND_Y + 158, CHASM.x1 - CHASM.x0, 12);
    // Grass strips.
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, GROUND_Y, CHASM.x0, 12);
    ctx.fillRect(CHASM.x1, GROUND_Y, VIEW.width - CHASM.x1, 12);
    // Dirt speckles.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 137) % VIEW.width;
      const y = GROUND_Y + 24 + ((i * 53) % 60);
      if (x > CHASM.x0 - 10 && x < CHASM.x1 + 10) continue;
      ctx.fillRect(x, y, 5, 3);
    }
    // Danger stripes at the chasm lips.
    ctx.save();
    ctx.beginPath();
    ctx.rect(CHASM.x0 - 26, GROUND_Y, 26, 12);
    ctx.rect(CHASM.x1, GROUND_Y, 26, 12);
    ctx.clip();
    ctx.fillStyle = '#e8b23a';
    ctx.fillRect(CHASM.x0 - 26, GROUND_Y, 26, 12);
    ctx.fillRect(CHASM.x1, GROUND_Y, 26, 12);
    ctx.fillStyle = '#22303c';
    for (let i = -2; i < 4; i++) {
      ctx.save();
      ctx.translate(CHASM.x0 - 26 + i * 12, GROUND_Y + 12);
      ctx.rotate(-0.6);
      ctx.fillRect(0, 0, 6, 16);
      ctx.restore();
      ctx.save();
      ctx.translate(CHASM.x1 + i * 12, GROUND_Y + 12);
      ctx.rotate(-0.6);
      ctx.fillRect(0, 0, 6, 16);
      ctx.restore();
    }
    ctx.restore();
  }

  drawHeightLine(ctx, tracker) {
    const done = tracker.challenges[1].done;
    ctx.save();
    ctx.strokeStyle = done ? '#58c96b' : 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT_LINE_Y);
    ctx.lineTo(VIEW.width, HEIGHT_LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = done ? '#2e7d3a' : '#22303c';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(done ? '✓ SKY LINE REACHED' : '— SKY LINE: build above here —', 18, HEIGHT_LINE_Y - 8);
    ctx.restore();
  }

  drawTarget(ctx, tracker) {
    const done = tracker.challenges[2].done;
    ctx.save();
    ctx.translate(TARGET.x, TARGET.y);
    ctx.fillStyle = done ? '#58c96b' : '#e8b23a';
    ctx.beginPath();
    ctx.ellipse(0, 0, TARGET.r, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = done ? '#2e7d3a' : '#8a6a1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, TARGET.r * 0.6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(0, 0, TARGET.r * 0.28, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22303c';
    ctx.fillText(done ? '✓ BULLSEYE!' : 'TARGET', 0, -18);
    ctx.restore();
  }

  drawBody(ctx, body) {
    const mat = MATERIALS[body.material] || MATERIALS.pine;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    if (body.shape === 'circle') {
      ctx.fillStyle = mat.fill;
      ctx.beginPath();
      ctx.arc(0, 0, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (body.material === 'rubber') {
        // Wheel hub and spokes.
        ctx.fillStyle = '#d8dee6';
        ctx.beginPath();
        ctx.arc(0, 0, body.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = mat.edge;
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.moveTo(Math.cos(a) * body.r * 0.45, Math.sin(a) * body.r * 0.45);
          ctx.lineTo(Math.cos(a) * body.r * 0.85, Math.sin(a) * body.r * 0.85);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (body.material === 'glass') {
        // Marble shine.
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(-body.r * 0.35, -body.r * 0.4, body.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mat.grain;
        ctx.beginPath();
        ctx.arc(body.r * 0.2, body.r * 0.25, body.r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (body.material === 'rope') {
        ctx.fillStyle = mat.edge;
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const w = body.hw * 2;
      const h = body.hh * 2;
      ctx.fillStyle = mat.fill;
      ctx.fillRect(-body.hw, -body.hh, w, h);
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2;
      ctx.strokeRect(-body.hw, -body.hh, w, h);
      // Material texture: grain lines for wood, rivets for steel, speckles for stone.
      if (body.material === 'pine') {
        ctx.strokeStyle = mat.grain;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-body.hw + 4, -body.hh * 0.3);
        ctx.lineTo(body.hw - 4, -body.hh * 0.3);
        ctx.moveTo(-body.hw + 4, body.hh * 0.35);
        ctx.lineTo(body.hw - 4, body.hh * 0.35);
        ctx.stroke();
        ctx.fillStyle = mat.edge;
        ctx.beginPath();
        ctx.arc(-body.hw + 8, 0, 2, 0, Math.PI * 2);
        ctx.arc(body.hw - 8, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (body.material === 'steel') {
        ctx.fillStyle = mat.grain;
        for (const sx of [-body.hw + 10, 0, body.hw - 10]) {
          ctx.beginPath();
          ctx.arc(sx, 0, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (body.material === 'stone') {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(-body.hw + 6, -body.hh + 6, 8, 5);
        ctx.fillRect(body.hw - 16, body.hh - 12, 9, 6);
        ctx.fillRect(-body.hw + 10, body.hh - 14, 6, 5);
      } else if (body.material === 'glass') {
        ctx.fillStyle = mat.grain;
        ctx.beginPath();
        ctx.moveTo(-body.hw + 6, body.hh - 4);
        ctx.lineTo(body.hw - 14, -body.hh + 4);
        ctx.lineWidth = 3;
        ctx.strokeStyle = mat.grain;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawJoint(ctx, joint) {
    if (joint.broken) return;
    const m = joint.midpoint();
    const strain = joint.strain || 0;
    // Green to red as the joint strains: force made visible.
    const r = Math.round(88 + strain * 167);
    const g = Math.round(180 - strain * 130);
    ctx.save();
    if (joint.kind === 'spring') {
      ctx.strokeStyle = `rgb(${r}, ${g}, 80)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const pa = joint.a;
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(joint.b.x, joint.b.y);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgb(${r}, ${g}, 60)`;
      ctx.strokeStyle = '#22303c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(m.x - 1.5, m.y - 1.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    for (const p of particles.particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, t);
      ctx.fillStyle = p.color;
      const size = p.shrink ? p.size * t + 0.5 : p.size;
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  drawGhost(ctx, toolbelt) {
    if (toolbelt.selectedTool || !toolbelt.mouse.inside) return;
    const part = toolbelt.selectedPart;
    const pos = toolbelt.ghostPosition();
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(pos.x, pos.y);
    ctx.rotate(toolbelt.angle);
    const mat = MATERIALS[part.material];
    ctx.fillStyle = mat.fill;
    ctx.strokeStyle = '#22303c';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    if (part.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, part.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-part.w / 2, -part.h / 2, part.w, part.h);
      ctx.strokeRect(-part.w / 2, -part.h / 2, part.w, part.h);
    }
    ctx.setLineDash([]);
    ctx.restore();
    // Snap crosshair.
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 48, 60, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pos.x - 8, pos.y);
    ctx.lineTo(pos.x + 8, pos.y);
    ctx.moveTo(pos.x, pos.y - 8);
    ctx.lineTo(pos.x, pos.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  drawGrabLine(ctx, world) {
    const g = world.grab;
    if (!g) return;
    const c = Math.cos(g.body.angle);
    const s = Math.sin(g.body.angle);
    const px = g.body.x + g.lx * c - g.ly * s;
    const py = g.body.y + g.lx * s + g.ly * c;
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 48, 60, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(g.mx, g.my);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.restore();
  }

  /** Draw one full frame: backdrop, challenges markers, bodies, joints, fx. */
  draw(world, tracker, toolbelt) {
    const ctx = this.ctx;
    const shake = world.particles.offset();
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.translate(shake.x, shake.y);
    this.drawBackdrop(ctx);
    this.drawHeightLine(ctx, tracker);
    this.drawTarget(ctx, tracker);
    this.drawGround(ctx);
    for (const body of world.bodies) {
      if (body.label === 'anchor' || body.static) continue;
      this.drawBody(ctx, body);
    }
    for (const joint of world.joints) this.drawJoint(ctx, joint);
    this.drawParticles(ctx, world.particles);
    this.drawGrabLine(ctx, world);
    this.drawGhost(ctx, toolbelt);
    ctx.restore();
  }
}
