const EXTENSION_CATEGORIES = {
  animation: { label: 'Animation', icon: '&#9654;', color: '#e91e63' },
  window: { label: 'Window', icon: '&#9744;', color: '#607d8b' },
  data: { label: 'Data', icon: '&#8596;', color: '#00bcd4' },
  scene: { label: 'Scene', icon: '&#9655;', color: '#3f51b5' },
};

const EXTENSION_NODES = {
  add_tween: {
    category: 'animation', label: 'Add Tween', desc: 'Interpolate a property over time',
    inputs: [{ name: 'Exec', type: 'exec' }, { name: 'Entity', type: 'data' }],
    outputs: [{ name: 'Exec', type: 'exec' }, { name: 'On Complete', type: 'exec' }],
    props: { property: 'x', from: 0, to: 100, duration: 1, easing: 'linear' },
  },
  move_window: {
    category: 'window', label: 'Move Window', desc: 'Move the game window to position',
    inputs: [{ name: 'Exec', type: 'exec' }, { name: 'X', type: 'data' }, { name: 'Y', type: 'data' }],
    outputs: [{ name: 'Exec', type: 'exec' }],
    props: {},
  },
  get_window_position: {
    category: 'window', label: 'Get Window Position', desc: 'Get current window X and Y',
    inputs: [],
    outputs: [{ name: 'X', type: 'data' }, { name: 'Y', type: 'data' }],
    props: {},
  },
  get_scene: {
    category: 'scene', label: 'Get Scene', desc: 'Get the current scene name',
    inputs: [],
    outputs: [{ name: 'Name', type: 'data' }],
    props: { scene: 'main' },
  },
  switch_scene: {
    category: 'scene', label: 'Switch Scene', desc: 'Switch to another scene',
    inputs: [{ name: 'Exec', type: 'exec' }],
    outputs: [{ name: 'Exec', type: 'exec' }],
    props: { scene: 'main' },
  },
  transmit: {
    category: 'scene', label: 'Transmit', desc: 'Send data on a channel',
    inputs: [{ name: 'Exec', type: 'exec' }, { name: 'Data', type: 'data' }],
    outputs: [{ name: 'Exec', type: 'exec' }],
    props: { channel: 'main' },
  },
  on_receive: {
    category: 'scene', label: 'On Receive', desc: 'Receive data from a channel',
    inputs: [],
    outputs: [{ name: 'Exec', type: 'exec' }, { name: 'Data', type: 'data' }],
    props: { channel: 'main' },
    events: true,
  },
  text_node: {
    category: 'data', label: 'Text', desc: 'Constant text value',
    inputs: [],
    outputs: [{ name: 'Text', type: 'data' }],
    props: { text: 'Hello' },
  },
  number_node: {
    category: 'data', label: 'Number', desc: 'Constant number value',
    inputs: [],
    outputs: [{ name: 'Value', type: 'data' }],
    props: { value: 0 },
  },
  string_node: {
    category: 'data', label: 'String', desc: 'Constant string value',
    inputs: [],
    outputs: [{ name: 'Value', type: 'data' }],
    props: { value: '' },
  },
  create_vector: {
    category: 'data', label: 'Create Vector', desc: 'Combine X and Y into a vector',
    inputs: [{ name: 'X', type: 'data' }, { name: 'Y', type: 'data' }],
    outputs: [{ name: 'Vector', type: 'data' }],
    props: {},
  },
  create_xy: {
    category: 'data', label: 'Create X,Y', desc: 'Split a vector into X and Y',
    inputs: [{ name: 'Vector', type: 'data' }],
    outputs: [{ name: 'X', type: 'data' }, { name: 'Y', type: 'data' }],
    props: {},
  },
  convert_format: {
    category: 'data', label: 'Convert', desc: 'Convert between number/string/bool',
    inputs: [{ name: 'Input', type: 'data' }],
    outputs: [{ name: 'Output', type: 'data' }],
    props: { fromFormat: 'number', toFormat: 'string' },
  },
};
