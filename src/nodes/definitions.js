const NODE_CATEGORIES = {
  events:   { label: 'Events',     color: '#e74c3c', icon: '\u26A1' },
  entities: { label: 'Entities',   color: '#9b59b6', icon: '\u25C6' },
  logic:    { label: 'Logic',      color: '#2ecc71', icon: '\u2661' },
  math:     { label: 'Math',       color: '#f39c12', icon: '\u00B1' },
  input:    { label: 'Input',      color: '#e67e22', icon: '\u2328' },
  transform:{ label: 'Transform',  color: '#1abc9c', icon: '\u21C4' },
  render:   { label: 'Render',     color: '#3498db', icon: '\u25CF' },
  sound:    { label: 'Sound',      color: '#e91e63', icon: '\u266B' },
  flow:     { label: 'Flow',       color: '#ff5722', icon: '\u2192' },
  variables:{ label: 'Variables',  color: '#00bcd4', icon: '\u2261' },
  camera:   { label: 'Camera',     color: '#607d8b', icon: '\u25CE' },
};

const NODE_DEFS = {
  on_start: {
    category: 'events', label: 'On Start',
    outputs: [{ name: '', type: 'exec' }], inputs: [],
    desc: 'Fires once when the game begins',
  },
  on_update: {
    category: 'events', label: 'On Update',
    outputs: [{ name: '', type: 'exec' }], inputs: [],
    desc: 'Fires every frame',
  },
  on_key_press: {
    category: 'events', label: 'On Key Press',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: 'Key', type: 'data' }],
    props: { key: 'space' },
    desc: 'Fires once when a key is pressed',
  },
  on_mouse_click: {
    category: 'events', label: 'On Mouse Click',
    outputs: [{ name: 'X', type: 'data' }, { name: 'Y', type: 'data' }, { name: '', type: 'exec' }],
    inputs: [],
    desc: 'Fires on mouse click',
  },
  on_timer: {
    category: 'events', label: 'On Timer',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [],
    props: { interval: 1.0 },
    desc: 'Fires at regular intervals (seconds)',
  },
  on_collision: {
    category: 'events', label: 'On Collision',
    outputs: [{ name: 'A', type: 'data' }, { name: 'B', type: 'data' }, { name: '', type: 'exec' }],
    inputs: [{ name: 'Tag A', type: 'data' }, { name: 'Tag B', type: 'data' }],
    desc: 'Fires when two tagged entities collide',
  },

  create_entity: {
    category: 'entities', label: 'Create 3D Entity',
    outputs: [{ name: 'Entity', type: 'data' }, { name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'X', type: 'data' }, { name: 'Y', type: 'data' }, { name: 'Z', type: 'data' }],
    props: { shape: 'cube', width: 1, height: 1, depth: 1, color: '#e94560', name: 'Entity' },
    desc: 'Creates a 3D cube, sphere, or plane',
  },
  destroy_entity: {
    category: 'entities', label: 'Destroy Entity',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }],
    desc: 'Destroys an entity',
  },
  get_entity: {
    category: 'entities', label: 'Get Entity',
    outputs: [{ name: 'Entity', type: 'data' }],
    inputs: [{ name: 'Name', type: 'data' }],
    props: { name: 'Player' },
    desc: 'Gets an entity by name',
  },
  find_by_tag: {
    category: 'entities', label: 'Find by Tag',
    outputs: [{ name: 'Entities', type: 'data' }, { name: 'Count', type: 'data' }],
    inputs: [{ name: 'Tag', type: 'data' }],
    props: { tag: 'player' },
    desc: 'Finds all entities with a tag',
  },
  set_property: {
    category: 'entities', label: 'Set Property',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'Value', type: 'data' }],
    props: { property: 'color', value: '#ff0000' },
    desc: 'Sets a property on an entity',
  },
  get_property: {
    category: 'entities', label: 'Get Property',
    outputs: [{ name: 'Value', type: 'data' }],
    inputs: [{ name: 'Entity', type: 'data' }],
    props: { property: 'x' },
    desc: 'Gets a property from an entity',
  },
  add_tag: {
    category: 'entities', label: 'Add Tag',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }],
    props: { tag: 'enemy' },
    desc: 'Adds a tag to an entity',
  },

  if_else: {
    category: 'logic', label: 'If / Else',
    outputs: [{ name: 'True', type: 'exec' }, { name: 'False', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Condition', type: 'data' }],
    desc: 'Branches based on condition',
  },
  compare: {
    category: 'logic', label: 'Compare',
    outputs: [{ name: 'Result', type: 'data' }],
    inputs: [{ name: 'A', type: 'data' }, { name: 'B', type: 'data' }],
    props: { operator: '==' },
    desc: 'Compares two values',
  },
  and_gate: { category: 'logic', label: 'AND', outputs: [{ name: 'Result', type: 'data' }], inputs: [{ name: 'A', type: 'data' }, { name: 'B', type: 'data' }], desc: 'Logical AND' },
  or_gate:  { category: 'logic', label: 'OR',  outputs: [{ name: 'Result', type: 'data' }], inputs: [{ name: 'A', type: 'data' }, { name: 'B', type: 'data' }], desc: 'Logical OR' },
  not_gate: { category: 'logic', label: 'NOT', outputs: [{ name: 'Result', type: 'data' }], inputs: [{ name: 'A', type: 'data' }], desc: 'Logical NOT' },

  math_op: {
    category: 'math', label: 'Math',
    outputs: [{ name: 'Result', type: 'data' }],
    inputs: [{ name: 'A', type: 'data' }, { name: 'B', type: 'data' }],
    props: { operator: '+' },
    desc: 'Add, subtract, multiply, divide',
  },
  number: {
    category: 'math', label: 'Number',
    outputs: [{ name: 'Value', type: 'data' }],
    inputs: [],
    props: { value: 0 },
    desc: 'Constant number',
  },
  random_number: {
    category: 'math', label: 'Random',
    outputs: [{ name: 'Value', type: 'data' }],
    inputs: [{ name: 'Min', type: 'data' }, { name: 'Max', type: 'data' }],
    desc: 'Random number between Min and Max',
  },
  math_function: {
    category: 'math', label: 'Math Function',
    outputs: [{ name: 'Result', type: 'data' }],
    inputs: [{ name: 'Value', type: 'data' }],
    props: { function: 'abs' },
    desc: 'abs, sin, cos, sqrt, floor, ceil, round',
  },

  is_key_down: {
    category: 'input', label: 'Key Down?',
    outputs: [{ name: 'Pressed', type: 'data' }],
    inputs: [],
    props: { key: 'w' },
    desc: 'True while a key is held',
  },
  get_mouse_pos: {
    category: 'input', label: 'Mouse Position',
    outputs: [{ name: 'X', type: 'data' }, { name: 'Y', type: 'data' }],
    inputs: [],
    desc: 'Current mouse position',
  },
  is_mouse_down: {
    category: 'input', label: 'Mouse Down?',
    outputs: [{ name: 'Down', type: 'data' }],
    inputs: [],
    desc: 'True while mouse button held',
  },

  move_3d: {
    category: 'transform', label: 'Move 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'DX', type: 'data' }, { name: 'DY', type: 'data' }, { name: 'DZ', type: 'data' }],
    desc: 'Moves entity in 3D space',
  },
  set_position_3d: {
    category: 'transform', label: 'Set Position 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'X', type: 'data' }, { name: 'Y', type: 'data' }, { name: 'Z', type: 'data' }],
    desc: 'Sets entity position in 3D',
  },
  set_velocity_3d: {
    category: 'transform', label: 'Set Velocity 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'VX', type: 'data' }, { name: 'VY', type: 'data' }, { name: 'VZ', type: 'data' }],
    desc: 'Sets continuous 3D velocity',
  },
  rotate_3d: {
    category: 'transform', label: 'Rotate 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'RX', type: 'data' }, { name: 'RY', type: 'data' }, { name: 'RZ', type: 'data' }],
    desc: 'Rotates entity in 3D (degrees/frame)',
  },
  set_rotation_3d: {
    category: 'transform', label: 'Set Rotation 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'RX', type: 'data' }, { name: 'RY', type: 'data' }, { name: 'RZ', type: 'data' }],
    desc: 'Sets entity rotation in 3D (degrees)',
  },

  set_color: {
    category: 'render', label: 'Set Color',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'Color', type: 'data' }],
    props: { color: '#e94560' },
    desc: 'Sets entity color',
  },
  set_scale_3d: {
    category: 'render', label: 'Set Scale 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'SX', type: 'data' }, { name: 'SY', type: 'data' }, { name: 'SZ', type: 'data' }],
    desc: 'Sets entity scale in 3D',
  },
  set_visibility: {
    category: 'render', label: 'Set Visibility',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'Visible', type: 'data' }],
    desc: 'Shows/hides entity',
  },
  set_size_3d: {
    category: 'render', label: 'Set Size 3D',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }, { name: 'W', type: 'data' }, { name: 'H', type: 'data' }, { name: 'D', type: 'data' }],
    desc: 'Sets entity width, height, depth',
  },

  set_camera: {
    category: 'camera', label: 'Set Camera',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Yaw', type: 'data' }, { name: 'Pitch', type: 'data' }, { name: 'Distance', type: 'data' }],
    desc: 'Sets camera orbit (yaw, pitch, distance)',
  },
  camera_follow: {
    category: 'camera', label: 'Camera Follow',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Entity', type: 'data' }],
    desc: 'Camera orbits and follows an entity',
  },

  sequence: {
    category: 'flow', label: 'Sequence',
    outputs: [{ name: '1', type: 'exec' }, { name: '2', type: 'exec' }, { name: '3', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }],
    desc: 'Executes outputs in order',
  },
  delay: {
    category: 'flow', label: 'Delay',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }],
    props: { seconds: 1.0 },
    desc: 'Waits before continuing',
  },
  for_loop: {
    category: 'flow', label: 'For Loop',
    outputs: [{ name: 'Loop', type: 'exec' }, { name: 'Done', type: 'exec' }, { name: 'Index', type: 'data' }],
    inputs: [{ name: '', type: 'exec' }],
    props: { count: 10 },
    desc: 'Loops N times',
  },
  do_once: {
    category: 'flow', label: 'Do Once',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }],
    desc: 'Only runs once',
  },

  set_variable: {
    category: 'variables', label: 'Set Variable',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }, { name: 'Value', type: 'data' }],
    props: { name: 'score', value: 0 },
    desc: 'Sets a game variable',
  },
  get_variable: {
    category: 'variables', label: 'Get Variable',
    outputs: [{ name: 'Value', type: 'data' }],
    inputs: [],
    props: { name: 'score' },
    desc: 'Gets a game variable',
  },
  increment_variable: {
    category: 'variables', label: 'Increment',
    outputs: [{ name: 'New Value', type: 'data' }, { name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }],
    props: { name: 'score', amount: 1 },
    desc: 'Adds to a variable',
  },

  play_sound: {
    category: 'sound', label: 'Play Sound',
    outputs: [{ name: '', type: 'exec' }],
    inputs: [{ name: '', type: 'exec' }],
    props: { frequency: 440, duration: 0.2, type: 'square', volume: 0.1 },
    desc: 'Plays a synthesized sound',
  },
};

const OPERATOR_OPTIONS = {
  compare: ['==', '!=', '>', '<', '>=', '<='],
  math_op: ['+', '-', '*', '/', '%', '**'],
  math_function: ['abs', 'sin', 'cos', 'sqrt', 'floor', 'ceil', 'round'],
};
const PROPERTY_OPTIONS = ['x','y','z','width','height','depth','color','rotationX','rotationY','rotationZ','visible','opacity','scaleX','scaleY','scaleZ','velocityX','velocityY','velocityZ','name','tags'];
const SHAPE_OPTIONS = ['cube', 'sphere', 'plane'];
const SOUND_TYPES = ['square', 'sine', 'sawtooth', 'triangle'];

function getOperatorOptions(t) { return OPERATOR_OPTIONS[t] || []; }
function getPropertyOptions() { return PROPERTY_OPTIONS; }
function getShapeOptions() { return SHAPE_OPTIONS; }
function getSoundTypeOptions() { return SOUND_TYPES; }
