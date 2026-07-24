(() => {
  const graph = new NodeGraph();
  const viewport = document.getElementById('game-viewport');
  const engine = new GameEngine(viewport);
  window._nodeifyEngine = engine;

  const editor = new NodeEditor(
    document.getElementById('node-editor'),
    document.getElementById('connection-canvas'),
    graph
  );

  const undoManager = new UndoManager();
  const selection = new SelectionManager(graph, editor);
  const clipboard = new Clipboard(graph);
  const contextMenu = new ContextMenu();
  const nodeSearch = new NodeSearchPopup((type) => {
    const cx = (editor.container.clientWidth / 2 - editor.panX) / editor.zoom;
    const cy = (editor.container.clientHeight / 2 - editor.panY) / editor.zoom;
    undoManager.execute(new AddNodeCommand(graph, editor, type, cx - 80, cy - 30));
  });

  let selectedGOId = null;
  let isRunning = false;
  let isPaused = false;
  let isGameView = false;
  let playInterval = null;
  let savedEntities = null;
  let savedVars = null;

  const consoleEl = document.getElementById('console-output');
  const consoleAutoScroll = document.getElementById('console-auto-scroll');

  function consoleLog(msg, type = 'log') {
    const entry = document.createElement('div');
    entry.className = 'console-entry ' + type;
    const now = new Date();
    const time = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const icons = { log: '\u25C6', warn: '\u26A0', error: '\u2716', info: '\u2139' };
    entry.innerHTML = `<span class="console-time">${time}</span><span class="console-icon">${icons[type] || ''}</span><span class="console-msg">${msg}</span>`;
    consoleEl.appendChild(entry);
    if (consoleAutoScroll.checked) consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  document.getElementById('btn-clear-console').addEventListener('click', () => { consoleEl.innerHTML = ''; });

  const _origLog = console.log.bind(console);
  console.log = (...args) => { _origLog(...args); consoleLog(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')); };

  function renderHierarchy() {
    const tree = document.getElementById('hierarchy-tree');
    tree.innerHTML = '';
    for (const entity of engine.entities.entities) {
      const item = document.createElement('div');
      item.className = 'go-item' + (selectedGOId === entity.id ? ' selected' : '');
      item.dataset.id = entity.id;
      item.draggable = true;
      const icons = { cube: '\u25A0', sphere: '\u25CF', plane: '\u25A1' };
      const icon = icons[entity.shape] || '\u25A0';
      item.innerHTML = `
        <span class="go-toggle"></span>
        <span class="go-icon">${icon}</span>
        <span class="go-name">${entity.name}</span>
        <span class="go-tag">${entity.tags.length ? entity.tags[0] : ''}</span>
        <span class="go-actions">
          <button class="go-act" data-act="rename" title="Rename">&#9998;</button>
          <button class="go-act" data-act="dup" title="Duplicate">&#10697;</button>
          <button class="go-act del" data-act="delete" title="Delete">&times;</button>
        </span>`;
      item.addEventListener('click', (e) => { if (e.target.closest('.go-act')) return; selectGO(entity.id); });
      item.addEventListener('dblclick', (e) => { e.stopPropagation(); startRenameGO(entity); });
      item.querySelector('[data-act="rename"]').addEventListener('click', (e) => { e.stopPropagation(); startRenameGO(entity); });
      item.querySelector('[data-act="dup"]').addEventListener('click', (e) => { e.stopPropagation(); duplicateGO(entity); });
      item.querySelector('[data-act="delete"]').addEventListener('click', (e) => { e.stopPropagation(); deleteGO(entity.id); });
      item.addEventListener('contextmenu', (e) => { e.preventDefault(); selectGO(entity.id); showGOContextMenu(e.clientX, e.clientY, entity); });
      tree.appendChild(item);
    }
  }

  function selectGO(id) {
    selectedGOId = id;
    renderHierarchy();
    renderInspector();
    const entity = engine.entities.getById(id);
    if (entity) {
      const graphTab = document.querySelector('[data-btab="graph-tab"]');
      if (entity.graphAttached && graphTab && !graphTab.classList.contains('active')) openEntityGraph(entity);
    }
  }

  function startRenameGO(entity) {
    const name = prompt('Rename GameObject:', entity.name);
    if (name && name.trim()) { entity.name = name.trim(); renderHierarchy(); renderInspector(); }
  }

  function duplicateGO(entity) {
    const clone = engine.entities.create({
      ...JSON.parse(JSON.stringify(entity)),
      id: undefined,
      name: entity.name + ' Copy',
      x: entity.x + 2,
    });
    renderHierarchy();
    selectGO(clone.id);
    consoleLog(`Duplicated "${entity.name}"`);
  }

  function deleteGO(id) {
    const entity = engine.entities.getById(id);
    const name = entity ? entity.name : 'GameObject';
    engine.entities.destroy(id);
    if (selectedGOId === id) { selectedGOId = null; renderInspector(); }
    renderHierarchy();
    consoleLog(`Deleted "${name}"`);
  }

  function addGameObject(shape) {
    const configs = {
      empty: { name: 'GameObject' },
      cube: { shape: 'cube', width: 1, height: 1, depth: 1, color: '#e94560', name: 'Cube' },
      sphere: { shape: 'sphere', width: 1, height: 1, depth: 1, color: '#4a9eff', name: 'Sphere' },
      plane: { shape: 'plane', width: 4, height: 0.1, depth: 4, color: '#66bb6a', name: 'Plane' },
    };
    const cfg = configs[shape] || configs.empty;
    const count = engine.entities.entities.filter(e => e.name.startsWith(cfg.name) && e.name !== cfg.name).length;
    if (count > 0) cfg.name += ' (' + count + ')';
    const ent = engine.entities.create(cfg);
    renderHierarchy();
    selectGO(ent.id);
    consoleLog(`Created "${ent.name}"`);
  }

  function showGOContextMenu(x, y, entity) {
    contextMenu.show(x, y, [
      { label: 'Rename', icon: '\u270E', action: () => startRenameGO(entity) },
      { label: 'Duplicate', icon: '\u229E', action: () => duplicateGO(entity) },
      { type: 'separator' },
      { label: 'Add Tag', icon: '\u25C6', action: () => {
        const tag = prompt('Tag:', entity.tags[0] || '');
        if (tag) { entity.tags = [tag.trim()]; renderHierarchy(); renderInspector(); }
      }},
      { type: 'separator' },
      { label: 'Edit Node Script', icon: '\u2192', action: () => openEntityGraph(entity) },
      { type: 'separator' },
      { label: 'Delete', icon: '\u2716', action: () => deleteGO(entity.id) },
    ]);
  }

  let activeGraphTarget = 'scene';
  let activeEntityId = null;
  let savedNodes = [];
  let savedConnections = [];
  let savedNextNodeId = 0;

  function openEntityGraph(entity) {
    if (!entity) return;
    if (!entity.graphAttached) entity.graphAttached = true;
    if (activeGraphTarget === 'scene' && activeEntityId === null) {
      savedNodes = graph.nodes;
      savedConnections = graph.connections;
      savedNextNodeId = graph.nextNodeId;
    } else if (activeGraphTarget === 'entity' && activeEntityId !== null) {
      const prev = engine.entities.getById(activeEntityId);
      if (prev) prev.graph = { nodes: graph.nodes, connections: graph.connections, nextNodeId: graph.nextNodeId };
    }
    activeGraphTarget = 'entity';
    activeEntityId = entity.id;
    graph.nodes = entity.graph ? entity.graph.nodes || [] : [];
    graph.connections = entity.graph ? entity.graph.connections || [] : [];
    graph.nextNodeId = entity.graph ? entity.graph.nextNodeId || 0 : 0;
    editor.clearAll();
    editor.rebuildAll();
    document.getElementById('status-info').textContent = 'Editing: ' + entity.name;
    consoleLog(`Editing graph: "${entity.name}"`);
    switchBottomTab('graph-tab');
  }

  function switchToSceneGraph() {
    if (activeGraphTarget === 'entity' && activeEntityId !== null) {
      const prev = engine.entities.getById(activeEntityId);
      if (prev) prev.graph = { nodes: graph.nodes, connections: graph.connections, nextNodeId: graph.nextNodeId };
    }
    activeGraphTarget = 'scene';
    activeEntityId = null;
    graph.nodes = savedNodes;
    graph.connections = savedConnections;
    graph.nextNodeId = savedNextNodeId;
    editor.clearAll();
    editor.rebuildAll();
    document.getElementById('status-info').textContent = 'Editing: Scene';
  }

  function renderInspector() {
    const insp = document.getElementById('inspector');
    const entity = selectedGOId !== null ? engine.entities.getById(selectedGOId) : null;
    if (!entity) { insp.innerHTML = '<div class="inspector-placeholder">Select a GameObject to inspect</div>'; return; }

    let html = '';
    html += `<div class="insp-component">
      <div class="insp-comp-header"><span class="insp-comp-toggle">\u25BC</span><span>${entity.name}</span></div>
      <div class="insp-comp-body">
        <div class="insp-row"><label>Name</label><input type="text" data-prop="name" value="${entity.name}"></div>
        <div class="insp-row"><label>Tag</label><input type="text" data-prop="tag" value="${entity.tags[0] || ''}" placeholder="None"></div>
      </div>
    </div>`;

    html += `<div class="insp-component">
      <div class="insp-comp-header"><span class="insp-comp-toggle">\u25BC</span><span>Transform</span></div>
      <div class="insp-comp-body">
        <div class="insp-row"><label>Pos X</label><input type="number" step="0.5" data-prop="x" value="${(entity.x || 0).toFixed(2)}"></div>
        <div class="insp-row"><label>Pos Y</label><input type="number" step="0.5" data-prop="y" value="${(entity.y || 0).toFixed(2)}"></div>
        <div class="insp-row"><label>Pos Z</label><input type="number" step="0.5" data-prop="z" value="${(entity.z || 0).toFixed(2)}"></div>
        <div class="insp-row"><label>Rot X</label><input type="number" step="5" data-prop="rotationX" value="${(entity.rotationX || 0).toFixed(1)}"></div>
        <div class="insp-row"><label>Rot Y</label><input type="number" step="5" data-prop="rotationY" value="${(entity.rotationY || 0).toFixed(1)}"></div>
        <div class="insp-row"><label>Rot Z</label><input type="number" step="5" data-prop="rotationZ" value="${(entity.rotationZ || 0).toFixed(1)}"></div>
      </div>
    </div>`;

    html += `<div class="insp-component">
      <div class="insp-comp-header"><span class="insp-comp-toggle">\u25BC</span><span>Shape</span></div>
      <div class="insp-comp-body">
        <div class="insp-row"><label>Type</label>
          <select data-prop="shape">
            <option value="cube" ${entity.shape === 'cube' ? 'selected' : ''}>Cube</option>
            <option value="sphere" ${entity.shape === 'sphere' ? 'selected' : ''}>Sphere</option>
            <option value="plane" ${entity.shape === 'plane' ? 'selected' : ''}>Plane</option>
          </select>
        </div>
        <div class="insp-row"><label>Color</label><input type="color" data-prop="color" value="${entity.color}"></div>
        <div class="insp-row"><label>Width</label><input type="number" step="0.5" data-prop="width" value="${entity.width}"></div>
        <div class="insp-row"><label>Height</label><input type="number" step="0.5" data-prop="height" value="${entity.height}"></div>
        <div class="insp-row"><label>Depth</label><input type="number" step="0.5" data-prop="depth" value="${entity.depth || 1}"></div>
      </div>
    </div>`;

    html += `<div class="insp-component">
      <div class="insp-comp-header"><span class="insp-comp-toggle">\u25BC</span><span>Physics</span></div>
      <div class="insp-comp-body">
        <div class="insp-row"><label>Vel X</label><input type="number" step="0.5" data-prop="velocityX" value="${entity.velocityX || 0}"></div>
        <div class="insp-row"><label>Vel Y</label><input type="number" step="0.5" data-prop="velocityY" value="${entity.velocityY || 0}"></div>
        <div class="insp-row"><label>Vel Z</label><input type="number" step="0.5" data-prop="velocityZ" value="${entity.velocityZ || 0}"></div>
      </div>
    </div>`;

    html += `<div class="insp-component">
      <div class="insp-comp-header"><span class="insp-comp-toggle">\u25BC</span><span>Node Script</span></div>
      <div class="insp-comp-body">
        <div class="insp-comp-row">
          <label>${entity.graphAttached ? 'Attached' : 'No script'}</label>
          <button class="insp-btn" id="btn-edit-graph">${entity.graphAttached ? 'Edit Script' : 'Attach Script'}</button>
        </div>
      </div>
    </div>`;

    insp.innerHTML = html;

    insp.querySelectorAll('input, select').forEach(input => {
      const handler = () => {
        const prop = input.dataset.prop;
        if (!prop) return;
        if (prop === 'tag') {
          entity.tags = input.value.trim() ? [input.value.trim()] : [];
          renderHierarchy();
        } else if (['opacity', 'x', 'y', 'z', 'width', 'height', 'depth', 'rotationX', 'rotationY', 'rotationZ', 'velocityX', 'velocityY', 'velocityZ', 'scaleX', 'scaleY', 'scaleZ'].includes(prop)) {
          entity[prop] = parseFloat(input.value) || 0;
        } else {
          entity[prop] = input.value;
        }
        renderHierarchy();
      };
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });

    insp.querySelectorAll('.insp-comp-header').forEach(header => {
      header.addEventListener('click', () => {
        const body = header.nextElementSibling;
        const toggle = header.querySelector('.insp-comp-toggle');
        if (body.style.display === 'none') { body.style.display = ''; toggle.textContent = '\u25BC'; }
        else { body.style.display = 'none'; toggle.textContent = '\u25B6'; }
      });
    });

    const editBtn = document.getElementById('btn-edit-graph');
    if (editBtn) editBtn.addEventListener('click', () => openEntityGraph(entity));
  }

  let _execTimers = {};
  let _execOnceFlags = {};

  function execNode(nodeId) {
    if (_execTimers['delay_' + nodeId]) return;
    const node = graph.nodes.find(n => n.id === nodeId);
    if (!node) return;
    editor.highlightExecuting(nodeId);
    setTimeout(() => editor.clearHighlights(), 200);
    const targets = (port) => graph.getExecTargets(nodeId, port);
    const data = (port) => graph.evaluateDataPort(node, port);
    const ent = (port) => { const e = data(port); return e && e.id !== undefined ? e : null; };

    switch (node.type) {
      case 'on_start': case 'on_update': targets(0).forEach(execNode); break;
      case 'on_key_press': if (engine.isKeyDown(node.props.key || 'space')) targets(0).forEach(execNode); break;
      case 'on_mouse_click': if (engine.consumeClick()) targets(0).forEach(execNode); break;
      case 'on_timer': break;
      case 'on_collision': {
        const aList = engine.entities.getByTag(node.props.tagA || 'a');
        const bList = engine.entities.getByTag(node.props.tagB || 'b');
        for (const a of aList) for (const b of bList) if (engine.entities.checkCollision(a, b)) targets(2).forEach(execNode);
        break;
      }
      case 'create_entity': {
        const e = engine.entities.create({ shape: node.props.shape || 'cube', width: node.props.width || 1, height: node.props.height || 1, depth: node.props.depth || 1, color: node.props.color || '#e94560', name: node.props.name || 'Entity', x: data(1) || 0, y: data(2) || 0, z: data(3) || 0 });
        graph.onceFlags['entity_' + nodeId] = e;
        targets(1).forEach(execNode);
        renderHierarchy();
        break;
      }
      case 'destroy_entity': { const e = ent(1); if (e) { engine.entities.destroy(e.id); renderHierarchy(); } break; }
      case 'get_entity': { const e = engine.entities.getByName(node.props.name || 'Player'); graph.onceFlags['got_' + nodeId] = e || null; break; }
      case 'set_property': { const e = ent(1); if (e) e[node.props.property] = data(2); targets(0).forEach(execNode); break; }
      case 'get_property': { const e = ent(1); if (e) graph.onceFlags['prop_' + nodeId] = e[node.props.property]; break; }
      case 'add_tag': { const e = ent(1); if (e) engine.entities.addTag(e.id, node.props.tag); targets(0).forEach(execNode); break; }
      case 'move_3d': { const e = ent(1); if (e) { e.x += data(2) || 0; e.y += data(3) || 0; e.z += data(4) || 0; } targets(0).forEach(execNode); break; }
      case 'set_position_3d': { const e = ent(1); if (e) { e.x = data(2); e.y = data(3); e.z = data(4); } targets(0).forEach(execNode); break; }
      case 'set_velocity_3d': { const e = ent(1); if (e) { e.velocityX = data(2); e.velocityY = data(3); e.velocityZ = data(4); } targets(0).forEach(execNode); break; }
      case 'rotate_3d': { const e = ent(1); if (e) { e.rotationX += data(2) || 0; e.rotationY += data(3) || 0; e.rotationZ += data(4) || 0; } targets(0).forEach(execNode); break; }
      case 'set_rotation_3d': { const e = ent(1); if (e) { e.rotationX = data(2); e.rotationY = data(3); e.rotationZ = data(4); } targets(0).forEach(execNode); break; }
      case 'set_color': { const e = ent(1); if (e) e.color = data(2) || node.props.color; targets(0).forEach(execNode); break; }
      case 'set_scale_3d': { const e = ent(1); if (e) { e.scaleX = data(2); e.scaleY = data(3); e.scaleZ = data(4); } targets(0).forEach(execNode); break; }
      case 'set_visibility': { const e = ent(1); if (e) e.visible = !!data(2); targets(0).forEach(execNode); break; }
      case 'set_size_3d': { const e = ent(1); if (e) { e.width = data(2); e.height = data(3); e.depth = data(4); } targets(0).forEach(execNode); break; }
      case 'set_camera': {
        engine.renderer.camera.yaw = data(1) || engine.renderer.camera.yaw;
        engine.renderer.camera.pitch = data(2) || engine.renderer.camera.pitch;
        engine.renderer.camera.distance = data(3) || engine.renderer.camera.distance;
        targets(0).forEach(execNode);
        break;
      }
      case 'camera_follow': {
        const e = ent(1);
        if (e) { engine.renderer.camera.targetX = e.x; engine.renderer.camera.targetY = e.y; engine.renderer.camera.targetZ = e.z; }
        targets(0).forEach(execNode);
        break;
      }
      case 'sequence': targets(0).forEach(execNode); targets(1).forEach(execNode); targets(2).forEach(execNode); break;
      case 'delay': {
        _execTimers['delay_' + nodeId] = true;
        setTimeout(() => { delete _execTimers['delay_' + nodeId]; targets(0).forEach(execNode); }, (node.props.seconds || 1) * 1000);
        break;
      }
      case 'for_loop': {
        for (let i = 0; i < (node.props.count || 10); i++) { graph.onceFlags['loop_idx_' + nodeId] = i; targets(0).forEach(execNode); }
        targets(1).forEach(execNode);
        break;
      }
      case 'do_once': if (_execOnceFlags[nodeId]) return; _execOnceFlags[nodeId] = true; targets(0).forEach(execNode); break;
      case 'if_else': targets(data(1) ? 0 : 1).forEach(execNode); break;
      case 'set_variable': engine.variables[node.props.name] = data(1) !== undefined ? data(1) : node.props.value; targets(0).forEach(execNode); break;
      case 'get_variable': graph.onceFlags['var_' + nodeId] = engine.variables[node.props.name]; break;
      case 'increment_variable': engine.variables[node.props.name] = (engine.variables[node.props.name] || 0) + (Number(node.props.amount) || 1); graph.onceFlags['var_inc_' + nodeId] = engine.variables[node.props.name]; targets(0).forEach(execNode); break;
      case 'play_sound': engine.playSound(node.props.frequency, node.props.duration, node.props.type, node.props.volume); targets(0).forEach(execNode); break;
      case 'compare': {
        const a = data(0), b = data(1);
        const op = node.props.operator || '==';
        graph.onceFlags['cmp_' + nodeId] = op === '==' ? a == b : op === '!=' ? a != b : op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : a <= b;
        break;
      }
      case 'and_gate': graph.onceFlags['and_' + nodeId] = !!data(0) && !!data(1); break;
      case 'or_gate': graph.onceFlags['or_' + nodeId] = !!data(0) || !!data(1); break;
      case 'not_gate': graph.onceFlags['not_' + nodeId] = !data(0); break;
      case 'number': graph.onceFlags['num_' + nodeId] = Number(node.props.value) || 0; break;
      case 'random_number': graph.onceFlags['rand_' + nodeId] = (Math.random() * ((data(1) || 1) - (data(0) || 0))) + (data(0) || 0); break;
      case 'math_op': {
        const a = Number(data(0)) || 0, b = Number(data(1)) || 0;
        const op = node.props.operator || '+';
        graph.onceFlags['math_' + nodeId] = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : op === '%' ? a % b : Math.pow(a, b);
        break;
      }
      case 'math_function': {
        const v = Number(data(0)) || 0;
        const fn = node.props.function || 'abs';
        graph.onceFlags['mfn_' + nodeId] = fn === 'abs' ? Math.abs(v) : fn === 'sin' ? Math.sin(v) : fn === 'cos' ? Math.cos(v) : fn === 'sqrt' ? Math.sqrt(v) : fn === 'floor' ? Math.floor(v) : fn === 'ceil' ? Math.ceil(v) : Math.round(v);
        break;
      }
      case 'is_key_down': graph.onceFlags['keyd_' + nodeId] = engine.isKeyDown(node.props.key || 'w'); break;
      case 'get_mouse_pos': { const m = engine.getMouse(); graph.onceFlags['mpos_' + nodeId] = m.x; graph.onceFlags['mpos_y_' + nodeId] = m.y; break; }
      case 'is_mouse_down': graph.onceFlags['mdwn_' + nodeId] = engine.isMouseDown(); break;
      case 'set_background': break;
      default: targets(0).forEach(execNode); break;
    }
  }

  function execTimerNodes(dt) {
    for (const node of graph.nodes) {
      if (node.type === 'on_timer') {
        const key = 'timer_' + node.id;
        if (!_execTimers[key]) _execTimers[key] = { elapsed: 0 };
        _execTimers[key].elapsed += dt;
        if (_execTimers[key].elapsed >= (node.props.interval || 1)) {
          _execTimers[key].elapsed = 0;
          targets(node.id, 0).forEach(execNode);
        }
      }
    }
  }

  function targets(nodeId, port) { return graph.getExecTargets(nodeId, port); }

  function fireEventNodes() {
    for (const node of graph.nodes) {
      if (node.type === 'on_start' || node.type === 'on_update') targets(node.id, 0).forEach(execNode);
      if (node.type === 'on_key_press' && engine.isKeyDown(node.props.key || 'space')) targets(node.id, 0).forEach(execNode);
      if (node.type === 'on_mouse_click' && engine.consumeClick()) targets(node.id, 0).forEach(execNode);
    }
  }

  function startGame() {
    if (isRunning) return;
    isRunning = true;
    isPaused = false;
    savedEntities = JSON.parse(JSON.stringify(engine.entities.entities));
    savedVars = { ...engine.variables };
    document.getElementById('btn-play').disabled = true;
    document.getElementById('btn-play').classList.add('playing');
    document.getElementById('btn-pause').disabled = false;
    document.getElementById('btn-stop').disabled = false;
    document.getElementById('btn-step').disabled = true;
    document.getElementById('status-info').textContent = 'Playing';
    document.getElementById('status-left').textContent = 'Playing';
    viewport.classList.add('running');
    engine.start();
    graph.resetTimers();
    _execTimers = {};
    _execOnceFlags = {};
    consoleLog('Game started', 'info');
    fireEventNodes();
    const updateNodes = graph.nodes.filter(n => n.type === 'on_update');
    if (updateNodes.length > 0) {
      let lastTime = performance.now();
      playInterval = setInterval(() => {
        if (isPaused) return;
        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        lastTime = now;
        engine.entities.update(dt);
        execTimerNodes(dt);
        updateNodes.forEach(n => targets(n.id, 0).forEach(execNode));
      }, 1000 / 60);
    }
    switchViewportView('game');
  }

  function pauseGame() {
    if (!isRunning) return;
    isPaused = !isPaused;
    document.getElementById('btn-pause').classList.toggle('paused', isPaused);
    document.getElementById('status-info').textContent = isPaused ? 'Paused' : 'Playing';
    consoleLog(isPaused ? 'Game paused' : 'Game resumed', 'info');
  }

  function stopGame() {
    if (!isRunning) return;
    isRunning = false;
    isPaused = false;
    if (playInterval) { clearInterval(playInterval); playInterval = null; }
    engine.stop();
    if (savedEntities) {
      engine.entities.entities.length = 0;
      engine.entities.nextId = 0;
      for (const e of savedEntities) engine.entities.create(e);
      savedEntities = null;
    }
    if (savedVars) { engine.variables = savedVars; savedVars = null; }
    document.getElementById('btn-play').disabled = false;
    document.getElementById('btn-play').classList.remove('playing');
    document.getElementById('btn-pause').disabled = true;
    document.getElementById('btn-pause').classList.remove('paused');
    document.getElementById('btn-stop').disabled = true;
    document.getElementById('btn-step').disabled = true;
    document.getElementById('status-info').textContent = 'Stopped';
    document.getElementById('status-left').textContent = 'Stopped';
    viewport.classList.remove('running');
    consoleLog('Game stopped', 'info');
    switchViewportView('scene');
    renderHierarchy();
  }

  function switchViewportView(view) {
    isGameView = view === 'game';
    document.querySelectorAll('#viewport-panel .ptab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    document.getElementById('viewport-overlay').querySelector('span').textContent = view === 'game' ? 'Game View' : 'Scene View';
  }

  function switchBottomTab(tabId) {
    document.querySelectorAll('#bottom-panel .ptab').forEach(t => t.classList.toggle('active', t.dataset.btab === tabId));
    document.querySelectorAll('#bottom-panel .btab').forEach(c => c.classList.toggle('active', c.id === tabId));
    if (tabId === 'graph-tab') editor._resize();
  }

  function buildPalette(filter = '') {
    const cats = document.getElementById('palette-categories');
    if (!cats) return;
    cats.innerHTML = '';
    const f = filter.toLowerCase();
    const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };
    const allCats = { ...NODE_CATEGORIES, ...EXTENSION_CATEGORIES };
    for (const [catKey, catDef] of Object.entries(allCats)) {
      const catEl = document.createElement('div');
      catEl.className = 'pal-category';
      const hdr = document.createElement('div');
      hdr.className = 'pal-cat-header';
      hdr.innerHTML = '<span class="pal-cat-icon" style="color:' + catDef.color + '">' + catDef.icon + '</span><span>' + catDef.label + '</span>';
      hdr.onclick = () => catEl.classList.toggle('collapsed');
      catEl.appendChild(hdr);
      const items = document.createElement('div');
      items.className = 'pal-items';
      let hasItems = false;
      for (const [nodeType, nodeDef] of Object.entries(allDefs)) {
        if (nodeDef.category !== catKey) continue;
        if (f && !nodeDef.label.toLowerCase().includes(f) && !nodeType.includes(f)) continue;
        hasItems = true;
        const item = document.createElement('div');
        item.className = 'pal-item';
        item.innerHTML = '<span class="pal-item-dot" style="background:' + catDef.color + '"></span>' + nodeDef.label;
        item.title = nodeDef.desc || '';
        item.draggable = true;
        item.addEventListener('dragstart', (e) => { e.dataTransfer.setData('nodeType', nodeType); e.dataTransfer.effectAllowed = 'copy'; });
        item.addEventListener('dblclick', () => {
          const cx = (editor.container.clientWidth / 2 - editor.panX) / editor.zoom;
          const cy = (editor.container.clientHeight / 2 - editor.panY) / editor.zoom;
          undoManager.execute(new AddNodeCommand(graph, editor, nodeType, cx - 80, cy - 30));
        });
        items.appendChild(item);
      }
      if (hasItems) { catEl.appendChild(items); cats.appendChild(catEl); }
    }
  }

  document.querySelectorAll('#viewport-panel .ptab').forEach(tab => {
    tab.addEventListener('click', () => { if (!isRunning) switchViewportView(tab.dataset.view); });
  });

  document.querySelectorAll('#bottom-panel .ptab').forEach(tab => {
    tab.addEventListener('click', () => switchBottomTab(tab.dataset.btab));
  });

  editor.container.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  editor.container.addEventListener('drop', (e) => {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData('nodeType');
    if (!nodeType) return;
    const rect = editor.container.getBoundingClientRect();
    const x = (e.clientX - rect.left - editor.panX) / editor.zoom;
    const y = (e.clientY - rect.top - editor.panY) / editor.zoom;
    undoManager.execute(new AddNodeCommand(graph, editor, nodeType, x - 80, y - 30));
  });

  document.querySelectorAll('.vsplitter, .hsplitter').forEach(splitter => {
    let dragging = false;
    const isVert = splitter.classList.contains('vsplitter');
    splitter.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragging = true;
      document.body.style.cursor = isVert ? 'col-resize' : 'row-resize';
      document.body.style.userSelect = 'none';
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const container = splitter.parentElement;
      const rect = container.getBoundingClientRect();
      if (isVert) {
        const panelLeft = document.getElementById(splitter.dataset.left);
        if (panelLeft) { const w = Math.max(150, Math.min(e.clientX - rect.left, rect.width - 200)); panelLeft.style.width = w + 'px'; panelLeft.style.flex = 'none'; }
      } else {
        const panelTop = document.getElementById(splitter.dataset.top);
        if (panelTop) { const h = Math.max(80, Math.min(e.clientY - rect.top, rect.height - 80)); panelTop.style.height = h + 'px'; panelTop.style.flex = 'none'; }
      }
    });
    document.addEventListener('mouseup', () => { if (dragging) { dragging = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; editor._resize(); } });
  });

  document.getElementById('btn-play').addEventListener('click', startGame);
  document.getElementById('btn-pause').addEventListener('click', pauseGame);
  document.getElementById('btn-stop').addEventListener('click', stopGame);
  document.getElementById('btn-add-go').addEventListener('click', () => addGameObject('empty'));
  document.getElementById('btn-add-cube').addEventListener('click', () => addGameObject('cube'));
  document.getElementById('btn-add-sphere').addEventListener('click', () => addGameObject('sphere'));
  document.getElementById('btn-add-plane').addEventListener('click', () => addGameObject('plane'));

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  function saveProject() {
    const name = document.getElementById('project-name-display').textContent || 'Untitled';
    const data = {
      version: 2,
      name,
      entities: engine.entities.entities.map(e => ({ ...e })),
      graph: activeGraphTarget === 'scene' ? { nodes: graph.nodes, connections: graph.connections, nextNodeId: graph.nextNodeId } : null,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.nodeify';
    a.click();
    URL.revokeObjectURL(a.href);
    consoleLog('Project saved: ' + name, 'info');
  }

  function loadProject() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.nodeify,.json';
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          document.getElementById('project-name-display').textContent = data.name || 'Untitled';
          engine.entities.entities.length = 0;
          engine.entities.nextId = 0;
          if (data.entities) for (const e of data.entities) engine.entities.create(e);
          if (data.graph) { graph.nodes = data.graph.nodes || []; graph.connections = data.graph.connections || []; graph.nextNodeId = data.graph.nextNodeId || 0; }
          editor.clearAll(); editor.rebuildAll(); renderHierarchy(); selectedGOId = null; renderInspector();
          consoleLog('Project loaded: ' + (data.name || 'Untitled'), 'info');
        } catch (err) { consoleLog('Failed to load: ' + err.message, 'error'); }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  const menuDefs = {
    file: [
      { label: 'New Scene', shortcut: 'Ctrl+N', action: () => { engine.entities.entities.length = 0; engine.entities.nextId = 0; graph.nodes = []; graph.connections = []; graph.nextNodeId = 0; savedNodes = []; savedConnections = []; savedNextNodeId = 0; editor.clearAll(); renderHierarchy(); selectedGOId = null; renderInspector(); }},
      { type: 'separator' },
      { label: 'Save', shortcut: 'Ctrl+S', action: saveProject },
      { label: 'Load', action: loadProject },
    ],
    edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', action: () => undoManager.undo() },
      { label: 'Redo', shortcut: 'Ctrl+Y', action: () => undoManager.redo() },
    ],
    gameobject: [
      { label: 'Create Empty', action: () => addGameObject('empty') },
      { type: 'separator' },
      { label: 'Cube', action: () => addGameObject('cube') },
      { label: 'Sphere', action: () => addGameObject('sphere') },
      { label: 'Plane', action: () => addGameObject('plane') },
    ],
    component: [
      { label: 'Node Script', action: () => { if (selectedGOId) openEntityGraph(engine.entities.getById(selectedGOId)); } },
    ],
    window: [
      { label: 'Console', action: () => switchBottomTab('console-tab') },
      { label: 'Node Graph', action: () => switchBottomTab('graph-tab') },
      { label: 'Project', action: () => switchBottomTab('project-tab') },
    ],
    help: [
      { label: 'Nodeify v2.0.0-alpha.3', action: () => {} },
    ],
  };

  let activeMenu = null;
  let menuOverlay = null;

  document.querySelectorAll('#menubar .menu-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const menuKey = item.dataset.menu;
      if (activeMenu === menuKey) { closeMenu(); return; }
      closeMenu();
      activeMenu = menuKey;
      item.classList.add('open');
      menuOverlay = document.createElement('div');
      menuOverlay.className = 'ctx-menu';
      for (const mi of (menuDefs[menuKey] || [])) {
        if (mi.type === 'separator') { const sep = document.createElement('div'); sep.className = 'ctx-menu-sep'; menuOverlay.appendChild(sep); }
        else {
          const el = document.createElement('div');
          el.className = 'ctx-menu-item';
          el.innerHTML = '<span>' + mi.label + '</span>' + (mi.shortcut ? '<span class="ctx-shortcut">' + mi.shortcut + '</span>' : '');
          el.addEventListener('click', () => { closeMenu(); mi.action(); });
          menuOverlay.appendChild(el);
        }
      }
      const rect = item.getBoundingClientRect();
      menuOverlay.style.left = rect.left + 'px';
      menuOverlay.style.top = rect.bottom + 'px';
      document.body.appendChild(menuOverlay);
    });
  });

  function closeMenu() {
    if (menuOverlay) { menuOverlay.remove(); menuOverlay = null; }
    activeMenu = null;
    document.querySelectorAll('#menubar .menu-item').forEach(i => i.classList.remove('open'));
  }
  document.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
    if (e.ctrlKey && e.key === 's') { e.preventDefault(); saveProject(); }
    if (e.key === 'F5') { e.preventDefault(); isRunning ? stopGame() : startGame(); }
    if (e.key === 'Delete' && editor.selectedNodeId !== null) undoManager.execute(new RemoveNodeCommand(graph, editor, editor.selectedNodeId));
    if (e.key === 'Delete' && selectedGOId !== null && !isRunning) deleteGO(selectedGOId);
    if (e.ctrlKey && e.key === 'z') { e.preventDefault(); undoManager.undo(); }
    if (e.ctrlKey && (e.key === 'y' || e.shiftKey && e.key === 'Z')) { e.preventDefault(); undoManager.redo(); }
    if (e.key === 'q') document.querySelector('[data-tool="hand"]')?.click();
    if (e.key === 'w' && !e.ctrlKey) document.querySelector('[data-tool="move"]')?.click();
    if (e.key === 'e') document.querySelector('[data-tool="rotate"]')?.click();
    if (e.key === 'r' && !e.ctrlKey) document.querySelector('[data-tool="scale"]')?.click();
  });

  editor.onNodeSelect = (node) => {
    document.querySelectorAll('.ne-node-props').forEach(el => el.remove());
    const def = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
    if (!def || !def.props || Object.keys(def.props).length === 0) return;
    const el = editor.nodeElements[node.id];
    if (!el) return;
    const props = document.createElement('div');
    props.className = 'ne-node-props';
    for (const [key, val] of Object.entries(def.props)) {
      const row = document.createElement('div');
      row.className = 'ne-node-prop';
      if (key === 'operator' && getOperatorOptions(node.type).length) {
        const sel = document.createElement('select');
        for (const opt of getOperatorOptions(node.type)) { const o = document.createElement('option'); o.value = opt; o.textContent = opt; if (node.props[key] === opt) o.selected = true; sel.appendChild(o); }
        sel.addEventListener('change', () => node.props[key] = sel.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(sel);
      } else if (key === 'property' && getPropertyOptions().length) {
        const sel = document.createElement('select');
        for (const opt of getPropertyOptions()) { const o = document.createElement('option'); o.value = opt; o.textContent = opt; if (node.props[key] === opt) o.selected = true; sel.appendChild(o); }
        sel.addEventListener('change', () => node.props[key] = sel.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(sel);
      } else if (key === 'shape' && getShapeOptions().length) {
        const sel = document.createElement('select');
        for (const opt of getShapeOptions()) { const o = document.createElement('option'); o.value = opt; o.textContent = opt; if (node.props[key] === opt) o.selected = true; sel.appendChild(o); }
        sel.addEventListener('change', () => node.props[key] = sel.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(sel);
      } else if (key === 'type' && getSoundTypeOptions().length) {
        const sel = document.createElement('select');
        for (const opt of getSoundTypeOptions()) { const o = document.createElement('option'); o.value = opt; o.textContent = opt; if (node.props[key] === opt) o.selected = true; sel.appendChild(o); }
        sel.addEventListener('change', () => node.props[key] = sel.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(sel);
      } else if (typeof val === 'number') {
        const inp = document.createElement('input'); inp.type = 'number'; inp.value = node.props[key];
        inp.addEventListener('change', () => node.props[key] = parseFloat(inp.value) || 0);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(inp);
      } else if (typeof val === 'string' && val.startsWith('#')) {
        const inp = document.createElement('input'); inp.type = 'color'; inp.value = node.props[key];
        inp.addEventListener('input', () => node.props[key] = inp.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(inp);
      } else {
        const inp = document.createElement('input'); inp.type = 'text'; inp.value = node.props[key];
        inp.addEventListener('change', () => node.props[key] = inp.value);
        row.innerHTML = '<label>' + key + '</label>'; row.appendChild(inp);
      }
      props.appendChild(row);
    }
    el.appendChild(props);
  };

  editor.onNodeDeselect = () => { document.querySelectorAll('.ne-node-props').forEach(el => el.remove()); };

  document.getElementById('hierarchy-tree').addEventListener('contextmenu', (e) => {
    if (e.target.closest('.go-item')) return;
    e.preventDefault();
    contextMenu.show(e.clientX, e.clientY, [
      { label: 'Create Empty', action: () => addGameObject('empty') },
      { type: 'separator' },
      { label: 'Create Cube', action: () => addGameObject('cube') },
      { label: 'Create Sphere', action: () => addGameObject('sphere') },
      { label: 'Create Plane', action: () => addGameObject('plane') },
    ]);
  });

  buildPalette();

  engine.entities.create({ name: 'Main Camera', shape: 'cube', x: 0, y: 6, z: 12, width: 0.5, height: 0.5, depth: 0.5, color: '#4a5568', tags: ['camera'] });
  engine.entities.create({ name: 'Baseplate', shape: 'plane', x: 0, y: 0, z: 0, width: 20, height: 0.2, depth: 20, color: '#48bb78', tags: ['ground'] });
  engine.entities.create({ name: 'Player', shape: 'cube', x: 0, y: 1.5, z: 0, width: 1, height: 2, depth: 1, color: '#e94560', tags: ['player'] });
  engine.entities.create({ name: 'Light', shape: 'cube', x: 5, y: 8, z: 5, width: 0.3, height: 0.3, depth: 0.3, color: '#f6e05e', tags: ['light'] });
  engine.entities.create({ name: 'Obstacle', shape: 'cube', x: 4, y: 1, z: -2, width: 1.5, height: 2, depth: 1.5, color: '#fc8181', tags: ['obstacle'] });
  engine.entities.create({ name: 'Score Label', shape: 'plane', x: -3, y: 3, z: 0, width: 0.1, height: 0.5, depth: 2, color: '#90cdf4', tags: ['ui'] });

  renderHierarchy();
  consoleLog('Nodeify v2.0.0-alpha.3 initialized', 'info');
  consoleLog('3D engine active — WebGL2 renderer', 'info');
  consoleLog('Default scene: Baseplate, Player, Obstacle, Light', 'info');
  document.getElementById('status-info').textContent = 'Ready';
  document.getElementById('status-left').textContent = 'Ready';
})();
