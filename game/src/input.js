// Tinkerworks — input: mouse and keyboard, translated into toolbelt and
// world actions. Coordinates are converted from screen to world space here,
// so the rest of the game never thinks about the canvas scale.
import { VIEW } from './config.js';
import { PARTS } from './materials.js';
import { TOOLS } from './tools.js';

export class InputHandler {
  constructor(canvas, toolbelt, world, hooks) {
    this.canvas = canvas;
    this.toolbelt = toolbelt;
    this.world = world;
    this.hooks = hooks; // {onPause, onClear, onMute, onHelp, onAction, onGesture}
    this.dragging = false;
    this.attach();
  }

  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = VIEW.width / rect.width;
    const scaleY = VIEW.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  attach() {
    const canvas = this.canvas;
    canvas.addEventListener('mousemove', (e) => {
      const p = this.toWorld(e);
      this.toolbelt.mouse.x = p.x;
      this.toolbelt.mouse.y = p.y;
      this.toolbelt.mouse.inside = true;
      if (this.toolbelt.selectedTool && this.toolbelt.selectedTool.id === 'wind' && this.dragging) {
        this.toolbelt.updateWind(p.x);
      }
      if (this.dragging && this.world.grab) this.world.moveGrab(p.x, p.y);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const p = this.toWorld(e);
      this.dragging = true;
      this.hooks.onGesture();
      const tool = this.toolbelt.selectedTool;
      if (tool && tool.id === 'wind') {
        this.toolbelt.startWind(p.x);
        return;
      }
      const result = this.toolbelt.click(p.x, p.y);
      this.hooks.onAction(result);
    });
    window.addEventListener('mouseup', () => {
      this.dragging = false;
      this.world.releaseGrab();
      this.toolbelt.endWind();
    });
    canvas.addEventListener('mouseleave', () => {
      this.toolbelt.mouse.inside = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        this.hooks.onPause();
        return;
      }
      if (key === 'r') { this.toolbelt.rotate(); return; }
      if (key === 'c') { this.hooks.onClear(); return; }
      if (key === 'm') { this.hooks.onMute(); return; }
      if (key === 'h') { this.hooks.onHelp(); return; }
      if (key === 'escape') { this.toolbelt.selectTool('grab'); return; }
      // Part keys 1-7 and tool keys g/w/x/b/f.
      const part = PARTS.find((p) => p.key === key);
      if (part) { this.toolbelt.selectPart(part.id); this.hooks.onAction('select'); return; }
      const tool = TOOLS.find((t) => t.key === key);
      if (tool) { this.toolbelt.selectTool(tool.id); this.hooks.onAction('select'); }
    });
  }
}
