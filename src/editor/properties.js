class PropertiesPanel {
  constructor(container, graph) {
    this.container = container;
    this.graph = graph;
    this.currentNode = null;
    this.onChange = null;
  }

  show(node) {
    this.currentNode = node;
    this.container.innerHTML = '';
    if (!node) {
      this.container.innerHTML = '<div class="prop-empty">Select a node to inspect</div>';
      return;
    }

    const def = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
    const cat = NODE_CATEGORIES[def.category] || EXTENSION_CATEGORIES[def.category];

    const header = document.createElement('div');
    header.className = 'prop-header';
    header.innerHTML = `<span class="prop-badge" style="background:${cat.color}">${cat.label}</span><span class="prop-title">${def.label}</span>`;
    this.container.appendChild(header);

    if (def.desc) {
      const desc = document.createElement('div');
      desc.className = 'prop-desc';
      desc.textContent = def.desc;
      this.container.appendChild(desc);
    }

    if (def.future) {
      const future = document.createElement('div');
      future.className = 'prop-future';
      future.textContent = '3D engine support required. Coming soon.';
      this.container.appendChild(future);
    }

    for (const [key, value] of Object.entries(node.props)) {
      this._addPropField(node, key, value);
    }

    if (def.inputs.length > 0) {
      this._addSection('Connections');
      def.inputs.forEach((inp, i) => {
        const conn = this.graph.connections.find(c => c.toNode === node.id && c.toPort === i);
        const el = document.createElement('div');
        el.className = 'prop-conn';
        if (conn) {
          const src = this.graph.nodes.find(n => n.id === conn.fromNode);
          const srcDef = src ? (NODE_DEFS[src.type] || EXTENSION_NODES[src.type]) : null;
          const srcCat = srcDef ? (NODE_CATEGORIES[srcDef.category] || EXTENSION_CATEGORIES[srcDef.category]) : null;
          el.innerHTML = `<span class="prop-conn-dot" style="background:${srcCat ? srcCat.color : '#666'}"></span>${inp.name || 'In ' + i}: <strong>${srcDef ? srcDef.label : '?'}</strong>`;
        } else {
          el.innerHTML = `<span class="prop-conn-dot"></span>${inp.name || 'In ' + i}: <em>unconnected</em>`;
        }
        this.container.appendChild(el);
      });
    }
  }

  _addSection(title) {
    const el = document.createElement('div');
    el.className = 'prop-section';
    el.textContent = title;
    this.container.appendChild(el);
  }

  _addPropField(node, key, value) {
    const group = document.createElement('div');
    group.className = 'prop-group';

    const label = document.createElement('label');
    label.className = 'prop-label';
    label.textContent = key.replace(/_/g, ' ');
    group.appendChild(label);

    if (key === 'operator') {
      const sel = document.createElement('select');
      sel.className = 'prop-input';
      getOperatorOptions(node.type).forEach(op => {
        const opt = document.createElement('option');
        opt.value = op; opt.textContent = op; opt.selected = op === value;
        sel.appendChild(opt);
      });
      sel.onchange = () => { node.props[key] = sel.value; if (this.onChange) this.onChange(node); };
      group.appendChild(sel);
    } else if (key === 'property') {
      const sel = document.createElement('select');
      sel.className = 'prop-input';
      getPropertyOptions().forEach(p => {
        const opt = document.createElement('option');
        opt.value = p; opt.textContent = p; opt.selected = p === value;
        sel.appendChild(opt);
      });
      sel.onchange = () => { node.props[key] = sel.value; if (this.onChange) this.onChange(node); };
      group.appendChild(sel);
    } else if (key === 'shape' || key === 'type') {
      const sel = document.createElement('select');
      sel.className = 'prop-input';
      getShapeOptions().forEach(s => {
        const opt = document.createElement('option');
        opt.value = s; opt.textContent = s; opt.selected = s === value;
        sel.appendChild(opt);
      });
      sel.onchange = () => { node.props[key] = sel.value; if (this.onChange) this.onChange(node); };
      group.appendChild(sel);
    } else if (key === 'function') {
      const sel = document.createElement('select');
      sel.className = 'prop-input';
      ['abs', 'sin', 'cos', 'sqrt', 'floor', 'ceil', 'round'].forEach(f => {
        const opt = document.createElement('option');
        opt.value = f; opt.textContent = f; opt.selected = f === value;
        sel.appendChild(opt);
      });
      sel.onchange = () => { node.props[key] = sel.value; if (this.onChange) this.onChange(node); };
      group.appendChild(sel);
    } else if (key === 'color') {
      const wrap = document.createElement('div');
      wrap.className = 'prop-color-wrap';
      const colorIn = document.createElement('input');
      colorIn.type = 'color'; colorIn.className = 'prop-color'; colorIn.value = value || '#ffffff';
      const textIn = document.createElement('input');
      textIn.type = 'text'; textIn.className = 'prop-input prop-color-text'; textIn.value = value || '#ffffff';
      colorIn.oninput = () => { textIn.value = colorIn.value; node.props[key] = colorIn.value; };
      textIn.oninput = () => { node.props[key] = textIn.value; colorIn.value = textIn.value; };
      wrap.appendChild(colorIn);
      wrap.appendChild(textIn);
      group.appendChild(wrap);
    } else if (typeof value === 'number') {
      const inp = document.createElement('input');
      inp.type = 'number'; inp.className = 'prop-input'; inp.value = value; inp.step = 'any';
      inp.oninput = () => { node.props[key] = parseFloat(inp.value) || 0; if (this.onChange) this.onChange(node); };
      group.appendChild(inp);
    } else if (typeof value === 'boolean') {
      const sel = document.createElement('select');
      sel.className = 'prop-input';
      ['true', 'false'].forEach(v => {
        const opt = document.createElement('option');
        opt.value = v; opt.textContent = v; opt.selected = v === String(value);
        sel.appendChild(opt);
      });
      sel.onchange = () => { node.props[key] = sel.value === 'true'; if (this.onChange) this.onChange(node); };
      group.appendChild(sel);
    } else {
      const inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'prop-input'; inp.value = value || '';
      inp.oninput = () => { node.props[key] = inp.value; if (this.onChange) this.onChange(node); };
      group.appendChild(inp);
    }

    this.container.appendChild(group);
  }

  clear() {
    this.currentNode = null;
    this.container.innerHTML = '<div class="prop-empty">Select a node to inspect</div>';
  }
}
