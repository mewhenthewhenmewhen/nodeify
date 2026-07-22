class NodeGraph {
  constructor() {
    this.nodes = [];
    this.connections = [];
    this.nextNodeId = 0;
    this.timers = {};
    this.onceFlags = {};
  }

  addNode(type, x, y, props = {}) {
    const def = NODE_DEFS[type] || EXTENSION_NODES[type];
    if (!def) return null;

    let defaultProps = {};
    if (def.props) {
      for (const [k, v] of Object.entries(def.props)) {
        if (v && typeof v === 'object' && 'default' in v) {
          defaultProps[k] = v.default;
        } else {
          defaultProps[k] = v;
        }
      }
    }

    const node = {
      id: this.nextNodeId++,
      type,
      x: x || 0,
      y: y || 0,
      inputs: def.inputs.map((inp, i) => ({ ...inp, portIndex: i })),
      outputs: def.outputs.map((out, i) => ({ ...out, portIndex: i })),
      props: { ...defaultProps, ...props },
    };
    this.nodes.push(node);
    return node;
  }

  removeNode(nodeId) {
    this.connections = this.connections.filter(c => c.fromNode !== nodeId && c.toNode !== nodeId);
    this.nodes = this.nodes.filter(n => n.id !== nodeId);
  }

  addConnection(fromNode, fromPort, toNode, toPort) {
    this.connections = this.connections.filter(c => !(c.toNode === toNode && c.toPort === toPort));
    this.connections.push({ fromNode, fromPort, toNode, toPort });
  }

  removeConnection(fromNode, fromPort, toNode, toPort) {
    this.connections = this.connections.filter(
      c => !(c.fromNode === fromNode && c.fromPort === fromPort && c.toNode === toNode && c.toPort === toPort)
    );
  }

  getNodeAtPort(nodeId, portIndex) {
    const node = this.nodes.find(n => n.id === nodeId);
    return node ? node : null;
  }

  getNodeOutput(nodeId, portIndex) {
    const conn = this.connections.find(c => c.toNode === nodeId && c.toPort === portIndex);
    if (!conn) return undefined;
    const sourceNode = this.nodes.find(n => n.id === conn.fromNode);
    if (!sourceNode) return undefined;
    return this.evaluateDataPort(sourceNode, conn.fromPort);
  }

  getExecTargets(nodeId, portIndex) {
    return this.connections
      .filter(c => c.fromNode === nodeId && c.fromPort === portIndex)
      .map(c => c.toNode);
  }

  evaluateDataPort(node, portIndex) {
    const engine = window._nodeifyEngine;
    if (!engine) return undefined;

    switch (node.type) {
      case 'number':
        return Number(node.props.value) || 0;

      case 'number_node':
        return Number(node.props.value) || 0;

      case 'text_node':
      case 'string_node':
        return node.props.text || node.props.value || '';

      case 'create_vector':
        return { x: this.getNodeOutput(node.id, 0) || 0, y: this.getNodeOutput(node.id, 1) || 0 };

      case 'create_xy':
        return portIndex === 0 ? this.getNodeOutput(node.id, 0) : this.getNodeOutput(node.id, 1);

      case 'convert_format': {
        const val = this.getNodeOutput(node.id, 0);
        if (node.props.toFormat === 'number') return Number(val) || 0;
        if (node.props.toFormat === 'string') return String(val);
        if (node.props.toFormat === 'boolean') return !!val;
        return val;
      }

      case 'is_key_down':
        return engine.isKeyDown(node.props.key);

      case 'get_mouse_pos':
        return portIndex === 0 ? engine.inputState.mouse.x : engine.inputState.mouse.y;

      case 'get_mouse_world':
        return portIndex === 0 ? engine.inputState.mouse.worldX : engine.inputState.mouse.worldY;

      case 'is_mouse_down':
        return engine.inputState.mouse.down;

      case 'get_variable':
        return engine.variables[node.props.name] !== undefined ? engine.variables[node.props.name] : (node.props.value || 0);

      case 'random_number': {
        const min = this.getNodeOutput(node.id, 0);
        const max = this.getNodeOutput(node.id, 1);
        return Math.random() * ((typeof max === 'number' ? max : 100) - (typeof min === 'number' ? min : 0)) + (typeof min === 'number' ? min : 0);
      }

      case 'math_op': {
        const a = this.getNodeOutput(node.id, 0);
        const b = this.getNodeOutput(node.id, 1);
        const nA = typeof a === 'number' ? a : 0;
        const nB = typeof b === 'number' ? b : 0;
        switch (node.props.operator) {
          case '+': return nA + nB;
          case '-': return nA - nB;
          case '*': return nA * nB;
          case '/': return nB !== 0 ? nA / nB : 0;
          case '%': return nB !== 0 ? nA % nB : 0;
          case '**': return Math.pow(nA, nB);
          default: return nA;
        }
      }

      case 'math_function': {
        const val = this.getNodeOutput(node.id, 0);
        const num = typeof val === 'number' ? val : 0;
        switch (node.props.function) {
          case 'abs': return Math.abs(num);
          case 'sin': return Math.sin(num);
          case 'cos': return Math.cos(num);
          case 'sqrt': return Math.sqrt(Math.abs(num));
          case 'floor': return Math.floor(num);
          case 'ceil': return Math.ceil(num);
          case 'round': return Math.round(num);
          default: return num;
        }
      }

      case 'compare': {
        const a = this.getNodeOutput(node.id, 0);
        const b = this.getNodeOutput(node.id, 1);
        switch (node.props.operator) {
          case '==': return a == b;
          case '!=': return a != b;
          case '>':  return a > b;
          case '<':  return a < b;
          case '>=': return a >= b;
          case '<=': return a <= b;
          default: return a == b;
        }
      }

      case 'and_gate': return !!this.getNodeOutput(node.id, 0) && !!this.getNodeOutput(node.id, 1);
      case 'or_gate':  return !!this.getNodeOutput(node.id, 0) || !!this.getNodeOutput(node.id, 1);
      case 'not_gate': return !this.getNodeOutput(node.id, 0);

      case 'increment_variable': {
        if (portIndex === 0) {
          const cur = engine.variables[node.props.name] || 0;
          return cur + (Number(node.props.amount) || 1);
        }
        return undefined;
      }

      case 'get_property': {
        const entity = this.getNodeOutput(node.id, 0);
        if (entity && typeof entity === 'object') return entity[node.props.property];
        return undefined;
      }

      case 'find_by_tag': {
        return engine.entities.getByTag(node.props.tag);
      }

      case 'get_entity': {
        return engine.entities.getByName(node.props.name);
      }

      case 'raycast': {
        if (portIndex === 1) return graph.onceFlags[`raycast_hit_${node.id}`] || null;
        if (portIndex === 2) return graph.onceFlags[`raycast_x_${node.id}`] || 0;
        if (portIndex === 3) return graph.onceFlags[`raycast_y_${node.id}`] || 0;
        return 0;
      }

      case 'get_window_position': {
        if (portIndex === 0) return typeof window.screenX === 'number' ? window.screenX : 0;
        if (portIndex === 1) return typeof window.screenY === 'number' ? window.screenY : 0;
        return 0;
      }

      case 'get_scene': {
        return node.props.scene || 'main';
      }

      case 'on_receive': {
        if (portIndex === 1) {
          const ch = node.props.channel || 'main';
          const engine = window._nodeifyEngine;
          if (engine && engine.scenes) {
            const last = engine.scenes._lastReceived && engine.scenes._lastReceived[ch];
            if (last !== undefined) return last;
          }
          return undefined;
        }
        return undefined;
      }

      default:
        return this.getNodeOutput(node.id, portIndex);
    }
  }

  resetTimers() {
    this.timers = {};
    this.onceFlags = {};
  }
}
