// Tinkerworks — tools: the build/spawn toolbar's behaviour. A tool is either
// a part to place (beam, wheel, crate, rope...) or an action (grab, weld,
// delete, bomb, wind). Placement previews a ghost with grid snap and rotation.
import { PARTS } from './materials.js';
import { VIEW } from './config.js';

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: 'g', hint: 'Drag parts around' },
  { id: 'weld', label: 'Weld', key: 'w', hint: 'Click two parts to pin them' },
  { id: 'delete', label: 'Delete', key: 'x', hint: 'Click a part to remove it' },
  { id: 'bomb', label: 'Bomb', key: 'b', hint: 'Click to blast a hole' },
  { id: 'wind', label: 'Wind', key: 'f', hint: 'Hold to blow a gust' },
];

export class Toolbelt {
  constructor(world) {
    this.world = world;
    this.selectedPart = PARTS[0];
    this.selectedTool = null; // null means "place the selected part"
    this.angle = 0;
    this.mouse = { x: 0, y: 0, inside: false };
    this.windDir = 1;
    this.windHeld = false;
  }

  selectPart(partId) {
    const part = PARTS.find((p) => p.id === partId);
    if (!part) return;
    this.selectedPart = part;
    this.selectedTool = null;
  }

  selectTool(toolId) {
    this.selectedTool = TOOLS.find((t) => t.id === toolId) || null;
  }

  rotate(step = Math.PI / 12) {
    this.angle = (this.angle + step) % (Math.PI * 2);
  }

  /** Snap the ghost to a 10 px grid, keeping it inside the play area. */
  ghostPosition() {
    const snap = 10;
    const x = Math.max(30, Math.min(VIEW.width - 30, Math.round(this.mouse.x / snap) * snap));
    const y = Math.max(30, Math.min(VIEW.height - 30, Math.round(this.mouse.y / snap) * snap));
    return { x, y };
  }

  /** The primary click: place, grab, weld, delete or bomb. */
  click(x, y) {
    if (this.selectedTool) {
      if (this.selectedTool.id === 'grab') {
        this.world.grabAt(x, y);
        return 'grab';
      }
      if (this.selectedTool.id === 'weld') {
        const joints = this.world.weldAt(x, y);
        return joints ? 'weld' : 'noweld';
      }
      if (this.selectedTool.id === 'delete') {
        const body = [...this.world.bodies].reverse().find((b) => !b.static && b.contains(x, y));
        if (body) {
          this.world.removeBody(body);
          return 'deleted';
        }
        return 'nodelete';
      }
      if (this.selectedTool.id === 'bomb') {
        this.world.explode(x, y);
        return 'bomb';
      }
      return null;
    }
    // Placing a part.
    const pos = this.ghostPosition();
    if (this.selectedPart.id === 'rope') {
      this.world.spawnRope(pos.x, pos.y, 6);
    } else {
      this.world.spawnPart(this.selectedPart, pos.x, pos.y, this.angle);
    }
    return 'placed';
  }

  /** While the wind tool is held, the world blows toward the last drag side. */
  startWind(x) {
    this.windHeld = true;
    this.windDir = x < VIEW.width / 2 ? -1 : 1;
  }

  updateWind(x) {
    if (!this.windHeld) return;
    this.windDir = x < VIEW.width / 2 ? -1 : 1;
    this.world.setWind(this.windDir);
    if (Math.random() < 0.5) {
      const edge = this.windDir > 0 ? 0 : VIEW.width;
      this.world.particles.windStreaks(edge, 80 + Math.random() * 480, this.windDir);
    }
  }

  endWind() {
    this.windHeld = false;
    this.world.setWind(0);
  }
}
