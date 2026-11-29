// Tinkerworks — world constants: canvas size, gravity, ground layout, palette.
// One clear job: every number the rest of the game tunes against lives here.
export const VIEW = { width: 1280, height: 720 };
export const GRAVITY = 1500; // px / s^2, chunky arcade weight
export const GROUND_Y = 620; // top of the ground band
export const CHASM = { x0: 540, x1: 740 }; // the gap the bridge challenge spans
export const MAX_BODIES = 140;
export const STEP = 1 / 60;
export const SUBSTEPS = 4;
export const ITERATIONS = 12;

export const COLORS = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  sun: '#ffd94d',
  hillFar: '#9ccb8f',
  hillNear: '#79b06a',
  groundTop: '#8a5a33',
  groundFill: '#6b4423',
  grass: '#58a34a',
  chasmDark: '#2c1c10',
  ink: '#22303c',
  panel: 'rgba(18, 32, 44, 0.82)',
  panelEdge: '#4a6b80',
  accent: '#ffb02e',
};

// Height line for the tower challenge (y in world px).
export const HEIGHT_LINE_Y = 190;
// Target pad for the bullseye challenge.
export const TARGET = { x: 1060, y: GROUND_Y, r: 52 };
