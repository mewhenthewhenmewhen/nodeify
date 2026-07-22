class NodeEditor {
  constructor(container, connCanvas, graph) {
    this.container = container;
    this.connCanvas = connCanvas;
    this.connCtx = connCanvas.getContext('2d');
    this.graph = graph;

    this.panX = 0;
    this.panY = 0;
    this.zoom = 1;
    this.selectedNodeId = null;
    this.draggingNode = null;
    this.dragOffX = 0;
    this.dragOffY = 0;
    this.connectingFrom = null;
    this.connectMouseX = 0;
    this.connectMouseY = 0;
    this.isPanning = false;
    this.panStartX = 0;
    this.panStartY = 0;
    this.nodeElements = {};
    this.onNodeSelect = null;
    this.onNodeDeselect = null;
    this.onNodeUpdate = null;

    this._setupEvents();
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.connCanvas.width = this.container.clientWidth;
    this.connCanvas.height = this.container.clientHeight;
    this.renderConnections();
  }

  _setupEvents() {
    this.container.addEventListener('mousedown', (e) => {
      if (e.target === this.container || e.target === this.connCanvas) {
        if (e.button === 0) {
          this.isPanning = true;
          this.panStartX = e.clientX - this.panX;
          this.panStartY = e.clientY - this.panY;
          this.deselectAll();
          e.preventDefault();
        }
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStartX;
        this.panY = e.clientY - this.panStartY;
        this._updateAllPositions();
        this.renderConnections();
        return;
      }

      if (this.draggingNode !== null) {
        const node = this.graph.nodes.find(n => n.id === this.draggingNode);
        if (node) {
          const rect = this.container.getBoundingClientRect();
          node.x = (e.clientX - rect.left - this.panX) / this.zoom - this.dragOffX;
          node.y = (e.clientY - rect.top - this.panY) / this.zoom - this.dragOffY;
          this._updateNodePos(node);
          this.renderConnections();
        }
        return;
      }

      if (this.connectingFrom) {
        this.connectMouseX = e.clientX;
        this.connectMouseY = e.clientY;
        this.renderConnections();
      }
    });

    document.addEventListener('mouseup', (e) => {
      this.isPanning = false;
      this.draggingNode = null;

      if (this.connectingFrom) {
        const target = this._getPortAt(e.clientX, e.clientY);
        if (target && target.dir !== this.connectingFrom.dir) {
          let fromNode, fromPort, toNode, toPort;
          if (this.connectingFrom.dir === 'output') {
            fromNode = this.connectingFrom.nodeId;
            fromPort = this.connectingFrom.port;
            toNode = target.nodeId;
            toPort = target.port;
          } else {
            fromNode = target.nodeId;
            fromPort = target.port;
            toNode = this.connectingFrom.nodeId;
            toPort = this.connectingFrom.port;
          }
          const fNode = this.graph.nodes.find(n => n.id === fromNode);
          const tNode = this.graph.nodes.find(n => n.id === toNode);
          if (fNode && tNode) {
            const fDef = NODE_DEFS[fNode.type] || EXTENSION_NODES[fNode.type];
            const tDef = NODE_DEFS[tNode.type] || EXTENSION_NODES[tNode.type];
            const outType = fDef.outputs[fromPort]?.type;
            const inType = tDef.inputs[toPort]?.type;
            if (outType && inType && outType === inType) {
              this.graph.addConnection(fromNode, fromPort, toNode, toPort);
            }
          }
        }
        this.connectingFrom = null;
        this.renderConnections();
        this._updatePortStates();
      }
    });

    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.container.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const oldZoom = this.zoom;
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      this.zoom = Math.max(0.2, Math.min(4, this.zoom * factor));
      this.panX = mx - (mx - this.panX) * (this.zoom / oldZoom);
      this.panY = my - (my - this.panY) * (this.zoom / oldZoom);
      this._updateAllPositions();
      this.renderConnections();
    });
  }

  _getPortAt(cx, cy) {
    const ports = this.container.querySelectorAll('.ne-port');
    for (const port of ports) {
      const r = port.getBoundingClientRect();
      const d = Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2));
      if (d < 15) {
        const nodeId = parseInt(port.closest('.ne-node').dataset.id);
        const isOut = port.classList.contains('ne-port-out');
        const node = this.graph.nodes.find(n => n.id === nodeId);
        if (!node) continue;
        const portEls = port.parentElement.querySelectorAll(isOut ? '.ne-port-out' : '.ne-port-in');
        let idx = 0;
        portEls.forEach((p, i) => { if (p === port) idx = i; });
        return { nodeId, port: idx, dir: isOut ? 'output' : 'input' };
      }
    }
    return null;
  }

  _updateAllPositions() {
    for (const node of this.graph.nodes) this._updateNodePos(node);
  }

  _updateNodePos(node) {
    const el = this.nodeElements[node.id];
    if (el) {
      el.style.transform = `translate(${this.panX + node.x * this.zoom}px, ${this.panY + node.y * this.zoom}px) scale(${this.zoom})`;
    }
  }

  _updatePortStates() {
    const connected = new Set();
    for (const c of this.graph.connections) {
      connected.add(`${c.fromNode}-out-${c.fromPort}`);
      connected.add(`${c.toNode}-in-${c.toPort}`);
    }
    this.container.querySelectorAll('.ne-port').forEach(p => {
      const nodeId = parseInt(p.closest('.ne-node')?.dataset.id);
      const isOut = p.classList.contains('ne-port-out');
      const portEls = p.parentElement.querySelectorAll(isOut ? '.ne-port-out' : '.ne-port-in');
      let idx = 0;
      portEls.forEach((el, i) => { if (el === p) idx = i; });
      const key = `${nodeId}-${isOut ? 'out' : 'in'}-${idx}`;
      p.classList.toggle('connected', connected.has(key));
    });
  }

  _getPortEl(nodeId, dir, portIndex) {
    const el = this.nodeElements[nodeId];
    if (!el) return null;
    const sel = dir === 'output' ? '.ne-port-out' : '.ne-port-in';
    return el.querySelectorAll(sel)[portIndex] || null;
  }

  addNodeElement(node) {
    const def = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
    const catDef = NODE_CATEGORIES[def.category] || EXTENSION_CATEGORIES[def.category];

    const el = document.createElement('div');
    el.className = 'ne-node';
    el.dataset.id = node.id;

    if (def.future) el.classList.add('future');

    el.title = def.desc || `${def.label} - ${catDef?.label || ''}`;

    const header = document.createElement('div');
    header.className = 'ne-node-header';
    header.style.background = catDef ? catDef.color : '#666';
    header.innerHTML = `<span class="ne-node-label">${def.label}</span><button class="ne-node-close" title="Delete">&times;</button>`;
    header.querySelector('.ne-node-close').onclick = (e) => {
      e.stopPropagation();
      this.removeNodeElement(node.id);
      this.graph.removeNode(node.id);
      if (this.selectedNodeId === node.id) {
        this.selectedNodeId = null;
        if (this.onNodeDeselect) this.onNodeDeselect();
      }
      this.renderConnections();
    };

    el.appendChild(header);

    const body = document.createElement('div');
    body.className = 'ne-node-body';
    const maxRows = Math.max(def.inputs.length, def.outputs.length, 1);

    for (let i = 0; i < maxRows; i++) {
      const row = document.createElement('div');
      row.className = 'ne-node-row';

      const inDef = def.inputs[i];
      const outDef = def.outputs[i];

      if (inDef) {
        const port = document.createElement('div');
        port.className = `ne-port ne-port-in port-${inDef.type}`;
        port.title = inDef.name || `Input ${i}`;
        port.dataset.portName = inDef.name || `In ${i}`;
        port.dataset.portType = inDef.type;
        port.dataset.nodeId = node.id;
        port.dataset.dir = 'in';
        port.dataset.index = i;
        const portLabel = document.createElement('span');
        portLabel.className = 'ne-port-label';
        portLabel.textContent = inDef.name || `In ${i}`;
        port.appendChild(portLabel);
        port.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.connectingFrom = { nodeId: node.id, port: i, dir: 'input' };
          this.connectMouseX = e.clientX;
          this.connectMouseY = e.clientY;
        });
        port.addEventListener('mouseup', () => {
          if (this.connectingFrom && this.connectingFrom.dir === 'output') {
            const fNode = this.graph.nodes.find(n => n.id === this.connectingFrom.nodeId);
            if (fNode) {
              const fDef = NODE_DEFS[fNode.type] || EXTENSION_NODES[fNode.type];
              const tDef = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
              if (fDef.outputs[this.connectingFrom.port]?.type === tDef.inputs[i]?.type) {
                this.graph.addConnection(this.connectingFrom.nodeId, this.connectingFrom.port, node.id, i);
                this.renderConnections();
                this._updatePortStates();
              }
            }
          }
        });
        row.appendChild(port);
      }

      const lbl = document.createElement('span');
      lbl.className = 'ne-node-label-inner';
      if (inDef && !outDef) lbl.textContent = inDef.name;
      else if (!inDef && outDef) lbl.textContent = outDef.name;
      else if (outDef) lbl.textContent = outDef.name;
      row.appendChild(lbl);

      if (outDef) {
        const port = document.createElement('div');
        port.className = `ne-port ne-port-out port-${outDef.type}`;
        port.title = outDef.name || `Output ${i}`;
        port.dataset.portName = outDef.name || `Out ${i}`;
        port.dataset.portType = outDef.type;
        port.dataset.nodeId = node.id;
        port.dataset.dir = 'out';
        port.dataset.index = i;
        const portLabel = document.createElement('span');
        portLabel.className = 'ne-port-label';
        portLabel.textContent = outDef.name || `Out ${i}`;
        port.appendChild(portLabel);
        port.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.connectingFrom = { nodeId: node.id, port: i, dir: 'output' };
          this.connectMouseX = e.clientX;
          this.connectMouseY = e.clientY;
        });
        row.appendChild(port);
      }

      body.appendChild(row);
    }

    el.appendChild(body);
    this.container.appendChild(el);
    this.nodeElements[node.id] = el;

    el.style.transform = `translate(${this.panX + node.x * this.zoom}px, ${this.panY + node.y * this.zoom}px) scale(${this.zoom})`;

    el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.ne-port, .ne-node-close, input, select')) return;
      e.stopPropagation();
      this.selectNode(node.id);
      this.draggingNode = node.id;
      const rect = this.container.getBoundingClientRect();
      this.dragOffX = (e.clientX - rect.left - this.panX) / this.zoom - node.x;
      this.dragOffY = (e.clientY - rect.top - this.panY) / this.zoom - node.y;
    });
  }

  removeNodeElement(nodeId) {
    const el = this.nodeElements[nodeId];
    if (el) { el.remove(); delete this.nodeElements[nodeId]; }
  }

  selectNode(nodeId) {
    this.deselectAll();
    this.selectedNodeId = nodeId;
    const el = this.nodeElements[nodeId];
    if (el) el.classList.add('selected');
    const node = this.graph.nodes.find(n => n.id === nodeId);
    if (node && this.onNodeSelect) this.onNodeSelect(node);
  }

  deselectAll() {
    if (this.selectedNodeId !== null) {
      const el = this.nodeElements[this.selectedNodeId];
      if (el) el.classList.remove('selected');
    }
    this.selectedNodeId = null;
    if (this.onNodeDeselect) this.onNodeDeselect();
  }

  highlightExecuting(nodeId) {
    const el = this.nodeElements[nodeId];
    if (el) el.classList.add('executing');
  }

  clearHighlights() {
    Object.values(this.nodeElements).forEach(el => el.classList.remove('executing'));
  }

  renderConnections() {
    const ctx = this.connCtx;
    ctx.clearRect(0, 0, this.connCanvas.width, this.connCanvas.height);

    for (const conn of this.graph.connections) {
      const fromEl = this._getPortEl(conn.fromNode, 'output', conn.fromPort);
      const toEl = this._getPortEl(conn.toNode, 'input', conn.toPort);
      if (!fromEl || !toEl) continue;

      const fr = fromEl.getBoundingClientRect();
      const tr = toEl.getBoundingClientRect();
      const cr = this.container.getBoundingClientRect();
      const x1 = fr.left + fr.width / 2 - cr.left;
      const y1 = fr.top + fr.height / 2 - cr.top;
      const x2 = tr.left + tr.width / 2 - cr.left;
      const y2 = tr.top + tr.height / 2 - cr.top;

      const fNode = this.graph.nodes.find(n => n.id === conn.fromNode);
      let color = '#4a5568';
      if (fNode) {
        const cat = NODE_CATEGORIES[NODE_DEFS[fNode.type]?.category] || EXTENSION_CATEGORIES[EXTENSION_NODES[fNode.type]?.category];
        if (cat) color = cat.color;
      }

      const dx = Math.abs(x2 - x1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (this.connectingFrom) {
      const fromEl = this._getPortEl(this.connectingFrom.nodeId, this.connectingFrom.dir, this.connectingFrom.port);
      if (fromEl) {
        const fr = fromEl.getBoundingClientRect();
        const cr = this.container.getBoundingClientRect();
        const x1 = fr.left + fr.width / 2 - cr.left;
        const y1 = fr.top + fr.height / 2 - cr.top;
        const x2 = this.connectMouseX - cr.left;
        const y2 = this.connectMouseY - cr.top;
        const dx = Math.abs(x2 - x1) * 0.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  rebuildAll() {
    for (const node of this.graph.nodes) this.addNodeElement(node);
    this.renderConnections();
    this._updatePortStates();
  }

  clearAll() {
    for (const el of Object.values(this.nodeElements)) el.remove();
    this.nodeElements = {};
  }
}
