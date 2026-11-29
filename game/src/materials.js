// Tinkerworks — materials: what each part is made of, and how it behaves.
// Density sets weight, restitution sets bounciness, friction sets grip.
// Colours are the material's identity in the render; every part wears its own.
export const MATERIALS = {
  pine: {
    name: 'Pine beam',
    density: 0.0009,
    restitution: 0.05,
    friction: 0.55,
    fill: '#c98f4e',
    edge: '#8a5a24',
    grain: '#a9713a',
    breakable: true,
  },
  steel: {
    name: 'Steel bar',
    density: 0.0028,
    restitution: 0.12,
    friction: 0.35,
    fill: '#8fa8bc',
    edge: '#4d6478',
    grain: '#6d8598',
    breakable: false,
  },
  rubber: {
    name: 'Rubber',
    density: 0.0011,
    restitution: 0.62,
    friction: 0.9,
    fill: '#3c3f46',
    edge: '#1d1f24',
    grain: '#565b66',
    breakable: false,
  },
  stone: {
    name: 'Stone block',
    density: 0.0024,
    restitution: 0.02,
    friction: 0.7,
    fill: '#9a9a92',
    edge: '#5f5f58',
    grain: '#7c7c74',
    breakable: false,
  },
  glass: {
    name: 'Glass pane',
    density: 0.0007,
    restitution: 0.18,
    friction: 0.2,
    fill: 'rgba(178, 224, 240, 0.75)',
    edge: '#7fb6cc',
    grain: 'rgba(255, 255, 255, 0.55)',
    breakable: true,
  },
  rope: {
    name: 'Rope',
    density: 0.0004,
    restitution: 0.0,
    friction: 0.4,
    fill: '#d9b06a',
    edge: '#8a6a30',
    grain: '#b98f45',
    breakable: true,
  },
};

/** Parts the toolbar can spawn: id, label, shape, size, material, key. */
export const PARTS = [
  { id: 'beam', label: 'Beam', key: '1', shape: 'box', w: 150, h: 16, material: 'pine' },
  { id: 'plank', label: 'Plank', key: '2', shape: 'box', w: 90, h: 14, material: 'pine' },
  { id: 'steelbar', label: 'Steel bar', key: '3', shape: 'box', w: 120, h: 12, material: 'steel' },
  { id: 'wheel', label: 'Wheel', key: '4', shape: 'circle', r: 30, material: 'rubber' },
  { id: 'ball', label: 'Marble', key: '5', shape: 'circle', r: 17, material: 'glass' },
  { id: 'crate', label: 'Crate', key: '6', shape: 'box', w: 46, h: 46, material: 'stone' },
  { id: 'rope', label: 'Rope', key: '7', shape: 'rope', material: 'rope' },
];
