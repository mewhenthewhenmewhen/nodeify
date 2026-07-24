(() => {
  const graph = new NodeGraph();
  const engine = new GameEngine(document.getElementById('game-canvas'));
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
  const propsPanel = new PropertiesPanel(document.getElementById('properties-content'), graph);
  const docking = new DockingManager();
  const menuBar = new MenuBar();
  const assets = new AssetBrowser(document.getElementById('assets-content'));
  const output = new OutputPanel(document.getElementById('output-content'));
  const projectSettings = new ProjectSettings();
  const themeManager = new ThemeManager();
  const exportManager = new ExportManager();
  const launcher = new ProjectLauncher(handleLauncherAction);
  const minimap = new Minimap(editor, document.getElementById('minimap-container'));
  const tileMapEditor = new TileMapEditor(null, engine.renderer);
  const animationTimeline = new AnimationTimeline(null);
  const findReplace = new FindReplace(graph, editor);
  const shortcutsEditor = new ShortcutsEditor();
  const entityHierarchy = new EntityHierarchy(document.getElementById('entity-hierarchy'), contextMenu);

  let isRunning = false;
  let playInterval = null;
  let snapEnabled = false;
  let snapSize = 16;
  let groups = [];
  let comments = [];
  let nextGroupId = 1;
  let nextCommentId = 1;
  let activeGraphTarget = 'scene';
  let activeEntityId = null;
  let savedNodes = [];
  let savedConnections = [];
  let savedNextNodeId = 0;

  window._nodeifyApp = {
    graph, engine, editor, undoManager, selection, clipboard,
    contextMenu, nodeSearch, propsPanel, docking, menuBar,
    assets, output, projectSettings, themeManager, exportManager,
    launcher, minimap, isRunning: () => isRunning,
    startGame, stopGame, stepGame, execNode, snapEnabled: () => snapEnabled,
    entityHierarchy,
  };

  // ===== PALETTE =====
  function buildPalette(filter = '') {
    const cats = document.getElementById('palette-categories');
    cats.innerHTML = '';
    const f = filter.toLowerCase();
    const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };
    const allCats = { ...NODE_CATEGORIES, ...EXTENSION_CATEGORIES };

    for (const [catKey, catDef] of Object.entries(allCats)) {
      const catEl = document.createElement('div');
      catEl.className = 'pal-category';
      const hdr = document.createElement('div');
      hdr.className = 'pal-cat-header';
      hdr.innerHTML = `<span class="pal-cat-icon" style="color:${catDef.color}">${catDef.icon}</span><span>${catDef.label}</span>`;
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
        if (nodeDef.future) item.classList.add('future');
        item.innerHTML = `<span class="pal-item-dot" style="background:${catDef.color}"></span>${nodeDef.label}`;
        item.title = nodeDef.desc || '';
        item.draggable = true;
        item.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('nodeType', nodeType);
          e.dataTransfer.effectAllowed = 'copy';
        });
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

  document.getElementById('palette-search').addEventListener('input', (e) => buildPalette(e.target.value));

  // ===== ENTITY HIERARCHY GRAPH SWITCHING =====
  const graphPlaceholder = document.getElementById('graph-placeholder');

  function showGraphPlaceholder(show) {
    if (graphPlaceholder) {
      graphPlaceholder.classList.toggle('hidden', !show);
    }
  }

  function switchToEntityGraph(entity) {
    if (activeGraphTarget === 'entity' && activeEntityId === (entity ? entity.id : null)) return;

    if (activeGraphTarget === 'scene' && !activeEntityId) {
      savedNodes = graph.nodes;
      savedConnections = graph.connections;
      savedNextNodeId = graph.nextNodeId;
    } else if (activeGraphTarget === 'entity' && activeEntityId !== null) {
      const prev = entityHierarchy.getEntity(activeEntityId);
      if (prev) {
        prev.graph = { nodes: graph.nodes, connections: graph.connections, nextNodeId: graph.nextNodeId };
      }
    }

    if (entity) {
      activeGraphTarget = 'entity';
      activeEntityId = entity.id;
      graph.nodes = entity.graph.nodes || [];
      graph.connections = entity.graph.connections || [];
      graph.nextNodeId = entity.graph.nextNodeId || 0;
      showGraphPlaceholder(false);
    } else {
      activeGraphTarget = 'scene';
      activeEntityId = null;
      graph.nodes = savedNodes;
      graph.connections = savedConnections;
      graph.nextNodeId = savedNextNodeId;
      showGraphPlaceholder(true);
    }

    editor.clearAll();
    for (const node of graph.nodes) editor.addNodeElement(node);
    editor.renderConnections();
    editor._updatePortStates();
    selection.deselectAll();
    propsPanel.clear();
    minimap.render();

    document.getElementById('status-text').textContent = entity
      ? `Editing: ${entity.name}` : 'Scene Script';
  }

  function openEntityGraph(entity) {
    if (!entity) return;
    if (!entity.graphAttached) {
      entity.graphAttached = true;
    }
    entityHierarchy.selectEntity(entity.id);
    showGraphPlaceholder(false);
    document.getElementById('status-text').textContent = `Editing: ${entity.name}`;
  }

  entityHierarchy.onEntitySelect = (entity) => {
    if (entity && entity.graphAttached) {
      switchToEntityGraph(entity);
    } else if (!entity) {
      switchToEntityGraph(null);
    } else {
      showGraphPlaceholder(true);
      editor.clearAll();
      editor.renderConnections();
      minimap.render();
      document.getElementById('status-text').textContent = `Selected: ${entity.name} (right-click to attach graph)`;
    }
  };

  entityHierarchy.onEditGraph = (entity) => openEntityGraph(entity);

  entityHierarchy.onEditScene = () => {
    if (activeGraphTarget === 'entity' && activeEntityId !== null) {
      const prev = entityHierarchy.getEntity(activeEntityId);
      if (prev) {
        prev.graph = { nodes: graph.nodes, connections: graph.connections, nextNodeId: graph.nextNodeId };
      }
    }
    activeGraphTarget = 'scene';
    activeEntityId = null;
    graph.nodes = savedNodes;
    graph.connections = savedConnections;
    graph.nextNodeId = savedNextNodeId;
    showGraphPlaceholder(false);
    editor.clearAll();
    for (const node of graph.nodes) editor.addNodeElement(node);
    editor.renderConnections();
    editor._updatePortStates();
    selection.deselectAll();
    propsPanel.clear();
    minimap.render();
    document.getElementById('status-text').textContent = 'Scene Script';
  };

  // Tab switching for left dock (Nodes / Entities)
  const leftDockTabs = document.querySelectorAll('#palette-panel .tab-btn');
  leftDockTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      leftDockTabs.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tabId = btn.dataset.tab;
      document.querySelectorAll('#palette-panel .tab-content').forEach(tc => {
        tc.style.display = tc.id === tabId ? '' : 'none';
      });
      if (tabId === 'palette-content' && activeGraphTarget === 'scene' && !activeEntityId) {
        showGraphPlaceholder(true);
      } else if (tabId === 'entities-content') {
        showGraphPlaceholder(true);
      }
    });
  });

  // ===== DRAG & DROP =====
  document.getElementById('editor-container').addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  document.getElementById('editor-container').addEventListener('drop', (e) => {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData('nodeType');
    if (!nodeType || !NODE_DEFS[nodeType] && !EXTENSION_NODES[nodeType]) return;
    const rect = document.getElementById('editor-container').getBoundingClientRect();
    let x = (e.clientX - rect.left - editor.panX) / editor.zoom;
    let y = (e.clientY - rect.top - editor.panY) / editor.zoom;
    if (snapEnabled) { x = Math.round(x / snapSize) * snapSize; y = Math.round(y / snapSize) * snapSize; }
    undoManager.execute(new AddNodeCommand(graph, editor, nodeType, x - 80, y - 20));
  });

  // ===== PROPERTIES =====
  editor.onNodeSelect = (node) => {
    selection.deselectAll();
    selection.select(node.id);
    propsPanel.show(node);
  };
  editor.onNodeDeselect = () => {
    selection.deselectAll();
    propsPanel.clear();
  };
  propsPanel.onChange = () => editor.renderConnections();

  // ===== CONTEXT MENU =====
  editor.container.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const nodeEl = e.target.closest('.ne-node');
    if (nodeEl) {
      const nodeId = parseInt(nodeEl.dataset.id);
      if (!selection.isSelected(nodeId)) selection.select(nodeId);
      showNodeContextMenu(e.clientX, e.clientY, nodeId);
    } else {
      showCanvasContextMenu(e.clientX, e.clientY);
    }
  });

  function showCanvasContextMenu(x, y) {
    const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };
    const allCats = { ...NODE_CATEGORIES, ...EXTENSION_CATEGORIES };

    const submenuItems = [];
    for (const [catKey, catDef] of Object.entries(allCats)) {
      const children = [];
      for (const [nodeType, nodeDef] of Object.entries(allDefs)) {
        if (nodeDef.category !== catKey) continue;
        children.push({
          label: nodeDef.label,
          icon: '',
          action: () => {
            const cx = (x - editor.container.getBoundingClientRect().left - editor.panX) / editor.zoom;
            const cy = (y - editor.container.getBoundingClientRect().top - editor.panY) / editor.zoom;
            undoManager.execute(new AddNodeCommand(graph, editor, nodeType, cx - 80, cy - 20));
          }
        });
      }
      if (children.length) submenuItems.push({ label: catDef.label, submenu: children, submenuSearch: true });
    }

    contextMenu.show(x, y, [
      { label: 'Add Node', submenu: submenuItems, submenuSearch: true },
      { type: 'separator' },
      { label: 'Paste', shortcut: 'Ctrl+V', action: () => doPaste(x, y) },
      { label: 'Select All', shortcut: 'Ctrl+A', action: () => selection.selectAll() },
      { type: 'separator' },
      { label: 'Frame Selected', shortcut: 'F', action: frameSelected },
      { label: 'Toggle Grid', action: toggleGrid },
      { label: 'Snap to Grid', shortcut: 'G', action: () => toggleSnap(), checked: snapEnabled },
    ]);
  }

  function showNodeContextMenu(x, y, nodeId) {
    contextMenu.show(x, y, [
      { label: 'Cut', shortcut: 'Ctrl+X', action: () => doCut() },
      { label: 'Copy', shortcut: 'Ctrl+C', action: () => doCopy() },
      { label: 'Duplicate', shortcut: 'Ctrl+D', action: () => doDuplicate() },
      { label: 'Delete', shortcut: 'Del', action: () => doDelete() },
      { type: 'separator' },
      { label: 'Disconnect All Ports', action: () => disconnectAllPorts(nodeId) },
      { type: 'separator' },
      { label: 'Add Comment', action: () => addComment(x, y) },
    ]);
  }

  // ===== SELECTION =====
  selection.onSelectionChange = () => {
    const sel = selection.getSelectedNodes();
    if (sel.length === 1) propsPanel.show(sel[0]);
    else if (sel.length === 0) propsPanel.clear();
    else propsPanel.clear();
  };

  // ===== EDITOR OVERRIDES FOR SELECTION =====
  const origNodeMousedown = editor._setupEvents;
  const origDragStart = editor.draggingNode;

  editor.container.addEventListener('mousedown', (e) => {
    if (e.target === editor.container || e.target === editor.connCanvas) {
      if (e.button === 0 && !e.shiftKey) {
        selection.deselectAll();
      }
      if (e.button === 0) {
        const rect = editor.container.getBoundingClientRect();
        selection.startBoxSelect(e.clientX - rect.left, e.clientY - rect.top);
      }
    }
  }, true);

  document.addEventListener('mouseup', (e) => {
    if (selection.boxSelectStart) {
      const rect = editor.container.getBoundingClientRect();
      selection.endBoxSelect(e.clientX - rect.left, e.clientY - rect.top);
    }
  });

  const origSelectNode = editor.selectNode.bind(editor);
  editor.selectNode = function(nodeId) {
    origSelectNode(nodeId);
    selection.select(nodeId, true);
  };

  const origDeselectAll = editor.deselectAll.bind(editor);
  editor.deselectAll = function() {
    origDeselectAll();
    selection.deselectAll();
  };

  // ===== CLIPBOARD OPERATIONS =====
  function doCopy() {
    const ids = selection.getSelectedIds();
    if (ids.length) clipboard.copy(ids);
  }

  function doCut() {
    const ids = selection.getSelectedIds();
    if (!ids.length) return;
    const batch = clipboard.cut(ids);
    undoManager.execute(batch);
    selection.deselectAll();
    propsPanel.clear();
    editor.renderConnections();
  }

  function doPaste(cx, cy) {
    const result = clipboard.paste(20, 20);
    if (!result) return;
    undoManager.execute(result.batch);
    selection.deselectAll();
    for (const [origId, newId] of Object.entries(result.idMap)) {
      selection.select(newId, true);
    }
  }

  function doDuplicate() {
    const ids = selection.getSelectedIds();
    if (!ids.length) return;
    const batch = clipboard.cut(ids);
    undoManager.execute(batch);
    const result = clipboard.paste(20, 20);
    if (result) {
      undoManager.execute(result.batch);
      selection.deselectAll();
      for (const [, newId] of Object.entries(result.idMap)) selection.select(newId, true);
    }
  }

  function doDelete() {
    const ids = selection.getSelectedIds();
    if (!ids.length) return;
    const cmds = ids.map(id => new RemoveNodeCommand(graph, editor, id));
    undoManager.execute(new BatchCommand(cmds));
    selection.deselectAll();
    propsPanel.clear();
    editor.renderConnections();
  }

  function disconnectAllPorts(nodeId) {
    graph.connections = graph.connections.filter(c => c.fromNode !== nodeId && c.toNode !== nodeId);
    editor.renderConnections();
    editor._updatePortStates();
  }

  // ===== FRAME SELECTED =====
  function frameSelected() {
    const nodes = selection.getSelectedNodes();
    if (!nodes.length && !graph.nodes.length) return;
    const targets = nodes.length ? nodes : graph.nodes;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of targets) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + 160); maxY = Math.max(maxY, n.y + 60);
    }
    const pad = 80;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const gw = maxX - minX + pad * 2;
    const gh = maxY - minY + pad * 2;
    const cr = editor.container.getBoundingClientRect();
    const zoom = Math.min(cr.width / gw, cr.height / gh, 2);
    editor.zoom = Math.max(0.2, Math.min(4, zoom));
    editor.panX = cr.width / 2 - cx * editor.zoom;
    editor.panY = cr.height / 2 - cy * editor.zoom;
    editor._updateAllPositions();
    editor.renderConnections();
    minimap.render();
  }

  // ===== GRID / SNAP =====
  function toggleGrid() {
    engine.renderer.gridVisible = !engine.renderer.gridVisible;
    engine.renderer.beginFrame();
    engine.renderer.drawGrid();
    engine.renderer.drawOrigin();
    engine.renderer.endFrame();
  }

  function toggleSnap() {
    snapEnabled = !snapEnabled;
    menuBar.setCheckState('snapGrid', snapEnabled);
    output.log(snapEnabled ? 'Snap to grid enabled' : 'Snap to grid disabled');
  }

  // ===== NODE SEARCH (double-click canvas) =====
  editor.container.addEventListener('dblclick', (e) => {
    if (e.target === editor.container || e.target === editor.connCanvas) {
      nodeSearch.show(e.clientX, e.clientY);
    }
  });

  // ===== COMMENTS =====
  function addComment(x, y) {
    const text = prompt('Comment text:');
    if (!text) return;
    const rect = editor.container.getBoundingClientRect();
    const cx = (x - rect.left - editor.panX) / editor.zoom;
    const cy = (y - rect.top - editor.panY) / editor.zoom;
    const el = document.createElement('div');
    el.className = 'ne-comment';
    el.contentEditable = true;
    el.textContent = text;
    el.style.transform = `translate(${editor.panX + cx * editor.zoom}px, ${editor.panY + cy * editor.zoom}px) scale(${editor.zoom})`;
    el.style.left = '0'; el.style.top = '0';
    editor.container.appendChild(el);
    comments.push({ id: nextCommentId++, el, x: cx, y: cy, text });

    let dragging = false, offX, offY;
    el.addEventListener('mousedown', (e) => {
      if (e.target.isContentEditable && document.activeElement === e.target) return;
      dragging = true;
      offX = (e.clientX - editor.panX) / editor.zoom - cx;
      offY = (e.clientY - editor.panY) / editor.zoom - cy;
      e.stopPropagation();
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const nx = (e.clientX - editor.panX) / editor.zoom - offX;
      const ny = (e.clientY - editor.panY) / editor.zoom - offY;
      el.style.transform = `translate(${editor.panX + nx * editor.zoom}px, ${editor.panY + ny * editor.zoom}px) scale(${editor.zoom})`;
    });
    document.addEventListener('mouseup', () => { dragging = false; });
  }

  // ===== SNAP NODE DRAG =====
  const origMouseUp = document.onmouseup;
  document.addEventListener('mouseup', (e) => {
    if (editor.draggingNode !== null && snapEnabled) {
      const node = graph.nodes.find(n => n.id === editor.draggingNode);
      if (node) {
        node.x = Math.round(node.x / snapSize) * snapSize;
        node.y = Math.round(node.y / snapSize) * snapSize;
        editor._updateNodePos(node);
        editor.renderConnections();
        minimap.render();
      }
    }
  }, true);

  // ===== EXECUTION =====
  function execNodeOnGraph(nodeId, targetGraph) {
    const node = targetGraph.nodes.find(n => n.id === nodeId);
    if (!node) return;

    const next = (port) => {
      if (port !== undefined) {
        for (const t of targetGraph.getExecTargets(nodeId, port)) execNodeOnGraph(t, targetGraph);
        return;
      }
      const def = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
      if (def && def.outputs) {
        def.outputs.forEach((out, i) => {
          if (out.type === 'exec') {
            for (const t of targetGraph.getExecTargets(nodeId, i)) execNodeOnGraph(t, targetGraph);
          }
        });
      }
    };

    execNodeSwitch(node, targetGraph, next);
  }

  function execNode(nodeId) {
    const node = graph.nodes.find(n => n.id === nodeId);
    if (!node) return;
    editor.highlightExecuting(nodeId);
    output.log(`Executing: ${NODE_DEFS[node.type]?.label || EXTENSION_NODES[node.type]?.label || node.type} [${nodeId}]`, 'info');

    const next = (port) => {
      if (port !== undefined) {
        for (const t of graph.getExecTargets(nodeId, port)) execNode(t);
        return;
      }
      const def = NODE_DEFS[node.type] || EXTENSION_NODES[node.type];
      if (def && def.outputs) {
        def.outputs.forEach((out, i) => {
          if (out.type === 'exec') {
            for (const t of graph.getExecTargets(nodeId, i)) execNode(t);
          }
        });
      }
    };

    execNodeSwitch(node, graph, next);
  }

   function execNodeSwitch(node, targetGraph, next) {
    switch (node.type) {
      case 'on_start': next(); break;
      case 'on_update': next(); break;
      case 'on_key_press': {
        const events = engine.pendingEvents.filter(e => e.type === 'key_press' && e.key === node.props.key);
        if (events.length > 0) next();
        break;
      }
      case 'on_mouse_click': {
        if (engine.pendingEvents.some(e => e.type === 'mouse_click')) next();
        break;
      }
      case 'on_timer': {
        const k = `timer_${nodeId}`;
        if (!targetGraph.timers[k]) targetGraph.timers[k] = 0;
        targetGraph.timers[k] += engine.deltaTime;
        if (targetGraph.timers[k] >= (node.props.interval || 1)) { targetGraph.timers[k] = 0; next(); }
        break;
      }
      case 'on_collision': {
        const tagA = targetGraph.getNodeOutput(nodeId, 0) || '';
        const tagB = targetGraph.getNodeOutput(nodeId, 1) || '';
        for (const [a, b] of engine.entities.findAllCollisions()) {
          if ((!tagA || a.tags.includes(tagA)) && (!tagB || b.tags.includes(tagB))) next(2);
        }
        break;
      }
      case 'on_receive': {
        const ch = node.props.channel || 'main';
        const k = `recv_${ch}_${nodeId}`;
        if (targetGraph.onceFlags[k]) {
          targetGraph.onceFlags[k] = false;
          next();
        }
        break;
      }
      case 'create_entity': {
        const xVal = targetGraph.getNodeOutput(nodeId, 1);
        const yVal = targetGraph.getNodeOutput(nodeId, 2);
        engine.entities.create({
          shape: node.props.shape, x: typeof xVal === 'number' ? xVal : 100, y: typeof yVal === 'number' ? yVal : 100,
          width: node.props.width, height: node.props.height, color: node.props.color, name: node.props.name,
        });
        next(); break;
      }
      case 'create_3d_entity': {
        const xVal = targetGraph.getNodeOutput(nodeId, 1);
        const yVal = targetGraph.getNodeOutput(nodeId, 2);
        const zVal = targetGraph.getNodeOutput(nodeId, 3);
        engine.entities.create({
          dimension: '3d', shape: node.props.shape || 'cube',
          x: typeof xVal === 'number' ? xVal : 100, y: typeof yVal === 'number' ? yVal : 100, z: typeof zVal === 'number' ? zVal : 100,
          width: node.props.width, height: node.props.height, depth: node.props.depth, color: node.props.color, name: node.props.name,
        });
        next(); break;
      }
      case 'create_text': {
        const xVal = targetGraph.getNodeOutput(nodeId, 1);
        const yVal = targetGraph.getNodeOutput(nodeId, 2);
        const textVal = targetGraph.getNodeOutput(nodeId, 3);
        engine.entities.create({
          shape: 'text', x: typeof xVal === 'number' ? xVal : 100, y: typeof yVal === 'number' ? yVal : 100,
          color: node.props.color, fontSize: node.props.fontSize, text: textVal !== undefined ? String(textVal) : '', name: node.props.name,
        });
        next(); break;
      }
      case 'destroy_entity': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') engine.entities.destroy(ent.id);
        next(); break;
      }
      case 'set_property': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const val = targetGraph.getNodeOutput(nodeId, 2);
        if (ent && typeof ent === 'object') ent[node.props.property] = val;
        next(); break;
      }
      case 'add_tag': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') engine.entities.addTag(ent.id, node.props.tag);
        next(); break;
      }
      case 'if_else': {
        const cond = targetGraph.getNodeOutput(nodeId, 1);
        next(cond ? 0 : 1); break;
      }
      case 'move': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const dx = targetGraph.getNodeOutput(nodeId, 2);
        const dy = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          ent.x += typeof dx === 'number' ? dx : 0;
          ent.y += typeof dy === 'number' ? dy : 0;
        }
        next(); break;
      }
      case 'set_position': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const xVal = targetGraph.getNodeOutput(nodeId, 2);
        const yVal = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          if (typeof xVal === 'number') ent.x = xVal;
          if (typeof yVal === 'number') ent.y = yVal;
        }
        next(); break;
      }
      case 'set_velocity': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const vx = targetGraph.getNodeOutput(nodeId, 2);
        const vy = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          ent.velocityX = typeof vx === 'number' ? vx : 0;
          ent.velocityY = typeof vy === 'number' ? vy : 0;
        }
        next(); break;
      }
      case 'rotate': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const deg = targetGraph.getNodeOutput(nodeId, 2);
        if (ent && typeof ent === 'object') ent.rotation += typeof deg === 'number' ? deg : 0;
        next(); break;
      }
      case 'bounce_screen': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') {
          if (ent.x <= 0 || ent.x + ent.width >= engine.renderer.scene.width) {
            ent.velocityX *= -1;
            ent.x = Math.max(0, Math.min(engine.renderer.scene.width - ent.width, ent.x));
          }
          if (ent.y <= 0 || ent.y + ent.height >= engine.renderer.scene.height) {
            ent.velocityY *= -1;
            ent.y = Math.max(0, Math.min(engine.renderer.scene.height - ent.height, ent.y));
          }
        }
        next(); break;
      }
      case 'set_background': {
        const color = targetGraph.getNodeOutput(nodeId, 1) || node.props.color;
        engine.renderer.scene.background = color;
        next(); break;
      }
      case 'set_color': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const color = targetGraph.getNodeOutput(nodeId, 2) || node.props.color;
        if (ent && typeof ent === 'object') ent.color = color;
        next(); break;
      }
      case 'set_scale': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const sx = targetGraph.getNodeOutput(nodeId, 2);
        const sy = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          ent.scaleX = typeof sx === 'number' ? sx : 1;
          ent.scaleY = typeof sy === 'number' ? sy : 1;
        }
        next(); break;
      }
      case 'set_visibility': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const vis = targetGraph.getNodeOutput(nodeId, 2);
        if (ent && typeof ent === 'object') ent.visible = vis !== false && vis !== 0;
        next(); break;
      }
      case 'hide_entity': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') ent.visible = false;
        next(); break;
      }
      case 'show_entity': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') ent.visible = true;
        next(); break;
      }
      case 'set_size': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const w = targetGraph.getNodeOutput(nodeId, 2);
        const h = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          if (typeof w === 'number') ent.width = w;
          if (typeof h === 'number') ent.height = h;
        }
        next(); break;
      }
      case 'set_transparency': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const opacity = targetGraph.getNodeOutput(nodeId, 2);
        if (ent && typeof ent === 'object') ent.opacity = typeof opacity === 'number' ? opacity : 1;
        next(); break;
      }
      case 'sequence': { next(0); next(1); next(2); break; }
      case 'delay': {
        const k = `delay_${nodeId}`;
        if (!targetGraph.timers[k]) targetGraph.timers[k] = 0;
        targetGraph.timers[k] += engine.deltaTime;
        if (targetGraph.timers[k] >= (node.props.seconds || 1)) { targetGraph.timers[k] = 0; next(); }
        break;
      }
      case 'for_loop': {
        const k = `loop_${nodeId}`;
        if (!targetGraph.timers[k]) targetGraph.timers[k] = 0;
        if (targetGraph.timers[k] < (node.props.count || 10)) { next(0); targetGraph.timers[k]++; }
        else { targetGraph.timers[k] = 0; next(1); }
        break;
      }
      case 'do_once': {
        const k = `once_${nodeId}`;
        if (!targetGraph.onceFlags[k]) { targetGraph.onceFlags[k] = true; next(); }
        break;
      }
      case 'set_variable': {
        const val = targetGraph.getNodeOutput(nodeId, 1);
        engine.variables[node.props.name] = val !== undefined ? val : node.props.value;
        next(); break;
      }
      case 'increment_variable': {
        const cur = engine.variables[node.props.name] || 0;
        engine.variables[node.props.name] = cur + (Number(node.props.amount) || 1);
        next(); break;
      }
      case 'play_sound': {
        engine.playSound(node.props.frequency, node.props.duration, node.props.type, node.props.volume);
        next(); break;
      }
      case 'set_camera': {
        const xVal = targetGraph.getNodeOutput(nodeId, 1);
        const yVal = targetGraph.getNodeOutput(nodeId, 2);
        if (typeof xVal === 'number') engine.renderer.camera.x = xVal;
        if (typeof yVal === 'number') engine.renderer.camera.y = yVal;
        next(); break;
      }
      case 'camera_follow': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') {
          engine.renderer.camera.x = ent.x + ent.width / 2;
          engine.renderer.camera.y = ent.y + ent.height / 2;
        }
        next(); break;
      }
      case 'toggle_grid': { engine.renderer.gridVisible = node.props.visible !== false; next(); break; }

      // Extension: Physics
      case 'enable_physics': {
        engine.physics.enabled = true;
        engine.physics.gravity.x = Number(node.props.gravityX) || 0;
        engine.physics.gravity.y = Number(node.props.gravityY) || 980;
        next(); break;
      }
      case 'add_rigid_body': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') {
          engine.physics.addBody(ent, {
            mass: Number(node.props.mass) || 1,
            friction: Number(node.props.friction) || 0.3,
            restitution: Number(node.props.restitution) || 0.5,
            isStatic: node.props.isStatic === true,
          });
        }
        next(); break;
      }
      case 'add_collider': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') {
          const body = engine.physics.getBody(ent.id);
          if (body) {
            body.collider.type = node.props.shape || 'box';
            body.collider.width = Number(node.props.width) || ent.width;
            body.collider.height = Number(node.props.height) || ent.height;
          }
        }
        next(); break;
      }
      case 'apply_force': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const fx = targetGraph.getNodeOutput(nodeId, 2);
        const fy = targetGraph.getNodeOutput(nodeId, 3);
        if (ent && typeof ent === 'object') {
          engine.physics.applyForce(ent.id, typeof fx === 'number' ? fx : 0, typeof fy === 'number' ? fy : 0);
        }
        next(); break;
      }
      case 'raycast': {
        const sx = targetGraph.getNodeOutput(nodeId, 1) || 0;
        const sy = targetGraph.getNodeOutput(nodeId, 2) || 0;
        const ex = targetGraph.getNodeOutput(nodeId, 3) || 0;
        const ey = targetGraph.getNodeOutput(nodeId, 4) || 0;
        const hit = engine.physics.raycast(sx, sy, ex, ey);
        if (hit) {
          targetGraph.onceFlags[`raycast_hit_${nodeId}`] = hit.entity;
          targetGraph.onceFlags[`raycast_x_${nodeId}`] = hit.x;
          targetGraph.onceFlags[`raycast_y_${nodeId}`] = hit.y;
        } else {
          targetGraph.onceFlags[`raycast_hit_${nodeId}`] = null;
          targetGraph.onceFlags[`raycast_x_${nodeId}`] = 0;
          targetGraph.onceFlags[`raycast_y_${nodeId}`] = 0;
        }
        next(); break;
      }

      // Extension: Animation
      case 'play_animation': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        const animName = node.props.animation || 'default';
        const animData = animationTimeline.animations[animName];
        if (animData && ent && typeof ent === 'object') {
          const props = animationTimeline.evaluate(animName, engine.time);
          for (const [k, v] of Object.entries(props)) {
            if (typeof v === 'number') ent[k] = v;
          }
        }
        next(); break;
      }
      case 'add_tween': {
        const ent = targetGraph.getNodeOutput(nodeId, 1);
        if (ent && typeof ent === 'object') {
          const prop = node.props.property || 'x';
          const from = Number(node.props.from) || 0;
          const to = Number(node.props.to) || 100;
          const dur = Number(node.props.duration) || 1;
          const k = `tween_${nodeId}`;
          if (!targetGraph.timers[k]) targetGraph.timers[k] = 0;
          targetGraph.timers[k] += engine.deltaTime;
          const t = Math.min(1, targetGraph.timers[k] / dur);
          const eased = animationTimeline._applyEasing(t, node.props.easing || 'linear');
          ent[prop] = from + (to - from) * eased;
          if (t >= 1) {
            targetGraph.timers[k] = 0;
            next(1);
            return;
          }
        }
        break;
      }

      // Extension: Tile Map
      case 'create_tilemap': {
        const tw = Number(node.props.width) || 16;
        const th = Number(node.props.height) || 16;
        const ts = Number(node.props.tileSize) || 32;
        const name = `tilemap_${nodeId}`;
        tileMapEditor.createTileMap(name, tw, th, ts);
        targetGraph.onceFlags[`tilemap_${nodeId}`] = tileMapEditor.tileMaps[name];
        next(0); break;
      }
      case 'paint_tile': {
        const tm = targetGraph.getNodeOutput(nodeId, 1);
        if (tm && tm.tiles) {
          const tx = Number(targetGraph.getNodeOutput(nodeId, 2)) || Number(node.props.tileX) || 0;
          const ty = Number(targetGraph.getNodeOutput(nodeId, 3)) || Number(node.props.tileY) || 0;
          const tId = Number(node.props.tileId) || 0;
          tileMapEditor.paintTile(tm.name, tx, ty, tId);
        }
        next(); break;
      }

      // Extension: Particles
      case 'add_emitter': {
        const maxP = Number(node.props.maxParticles) || 100;
        const rate = Number(node.props.rate) || 20;
        const life = Number(node.props.lifetime) || 2;
        const spread = Number(node.props.spread) || 360;
        const color = node.props.color || '#ffffff';
        const emitterKey = `emitter_${nodeId}`;
        if (!targetGraph.onceFlags[emitterKey]) {
          targetGraph.onceFlags[emitterKey] = { particles: [], timer: 0 };
        }
        const emitter = targetGraph.onceFlags[emitterKey];
        emitter.timer += engine.deltaTime;
        const interval = 1 / rate;
        while (emitter.timer >= interval && emitter.particles.length < maxP) {
          emitter.timer -= interval;
          const angle = (Math.random() * spread - spread / 2) * Math.PI / 180;
          const speed = 50 + Math.random() * 100;
          emitter.particles.push({
            x: 0, y: 0,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: life,
            age: 0,
            color,
          });
        }
        for (const p of emitter.particles) {
          p.x += p.vx * engine.deltaTime;
          p.y += p.vy * engine.deltaTime;
          p.age += engine.deltaTime;
        }
        emitter.particles = emitter.particles.filter(p => p.age < p.life);
        next(); break;
      }

      // Extension: Window
      case 'move_window': {
        const x = targetGraph.getNodeOutput(nodeId, 1);
        const y = targetGraph.getNodeOutput(nodeId, 2);
        if (window.electronAPI && typeof x === 'number' && typeof y === 'number') {
          try { window.electronAPI.moveWindow?.(x, y); } catch {}
        }
        next(); break;
      }
      case 'move_window_by': {
        const dx = targetGraph.getNodeOutput(nodeId, 1);
        const dy = targetGraph.getNodeOutput(nodeId, 2);
        if (window.electronAPI && typeof dx === 'number' && typeof dy === 'number') {
          try { window.electronAPI.moveWindowBy?.(dx, dy); } catch {}
        }
        next(); break;
      }
      case 'get_window_position': {
        const x = typeof window.screenX === 'number' ? window.screenX : 0;
        const y = typeof window.screenY === 'number' ? window.screenY : 0;
        targetGraph.onceFlags[`winX_${nodeId}`] = x;
        targetGraph.onceFlags[`winY_${nodeId}`] = y;
        next(); break;
      }
      case 'create_new_window': {
        const w = Number(node.props.width) || 800;
        const h = Number(node.props.height) || 600;
        const t = node.props.title || 'Nodeify Window';
        try { window.open('', '_blank', `width=${w},height=${h},menubar=no,toolbar=no`); } catch {}
        next(); break;
      }

      // Extension: Scene
      case 'get_scene': {
        next(); break;
      }
      case 'switch_scene': {
        const sceneName = node.props.scene || 'main';
        engine.scenes.switchScene(sceneName);
        output.log(`Switched to scene: ${sceneName}`);
        next(); break;
      }
      case 'transmit': {
        const ch = node.props.channel || 'main';
        const val = targetGraph.getNodeOutput(nodeId, 1);
        engine.scenes.transmit(ch, val);
        for (const rn of targetGraph.nodes) {
          if (rn.type === 'on_receive' && rn.props.channel === ch) {
            targetGraph.onceFlags[`recv_${ch}_${rn.id}`] = true;
          }
        }
        next(); break;
      }

      // Extension: Data
      case 'text_node': { break; }
      case 'number_node': { break; }
      case 'string_node': { break; }
      case 'create_vector': { break; }
      case 'create_xy': { break; }
      case 'convert_format': { break; }

      default: next();
    }
  }

  // ===== GAME LOOP =====
  function gameFrame() {
    engine.deltaTime = 1 / 60;
    engine.time += engine.deltaTime;
    engine.inputManager.update();
    editor.clearHighlights();
    for (const node of graph.nodes.filter(n => n.type === 'on_update')) execNode(node.id);
    for (const se of entityHierarchy.entities) {
      if (se.graph && se.graph.nodes) {
        for (const node of se.graph.nodes.filter(n => n.type === 'on_update')) {
          execNodeOnGraph(node.id, se.graph);
        }
      }
    }
    engine.physics.update(engine.deltaTime);
    engine.entities.update(engine.deltaTime);

    for (const node of graph.nodes.filter(n => n.type === 'add_emitter')) {
      execNode(node.id);
    }

    engine.renderer.beginFrame();
    engine.renderer.drawGrid();
    engine.renderer.drawOrigin();

    for (const node of graph.nodes.filter(n => n.type === 'create_tilemap')) {
      const tm = graph.onceFlags[`tilemap_${node.id}`];
      if (tm) engine.renderer.drawTileMap(tm);
    }

    for (const ent of engine.entities.entities) {
      if (ent.layer === 'world') engine.renderer.drawEntity(ent);
    }

    for (const node of graph.nodes.filter(n => n.type === 'add_emitter')) {
      const emitter = graph.onceFlags[`emitter_${node.id}`];
      if (emitter) {
        const ctx = engine.renderer.ctx;
        for (const p of emitter.particles) {
          const alpha = 1 - p.age / p.life;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;
      }
    }

    engine.renderer.drawPhysicsDebug(engine.physics);
    engine.renderer.endFrame();
    engine.renderer.drawHUD(engine.entities.entities);
    engine.pendingEvents = [];
    editor.renderConnections();
    minimap.render();
  }

  function startGame() {
    if (isRunning) return;
    isRunning = true;
    engine.reset();
    graph.resetTimers();
    engine.inputManager.startGamepadPolling();
    document.getElementById('btn-play').classList.add('active');
    document.getElementById('status-text').textContent = 'Running';
    output.log('Game started');
    engine.focus();

    for (const se of entityHierarchy.entities) {
      const ent = engine.entities.create({
        shape: se.shape,
        x: se.x,
        y: se.y,
        width: se.width,
        height: se.height,
        color: se.color,
        name: se.name,
        tags: [...se.tags],
        visible: se.visible,
        opacity: se.opacity,
        rotation: se.rotation,
        scaleX: se.scaleX,
        scaleY: se.scaleY,
        layer: se.layer,
        dimension: se.dimension,
        z: se.z,
        depth: se.depth,
        fontSize: se.fontSize,
        text: se.text,
        border: se.border,
        borderColor: se.borderColor,
        borderWidth: se.borderWidth,
        image: se.image,
      });
      se._engineEntity = ent;
    }

    for (const node of graph.nodes.filter(n => n.type === 'on_start')) execNode(node.id);
    for (const se of entityHierarchy.entities) {
      if (se.graph && se.graph.nodes) {
        for (const node of se.graph.nodes.filter(n => n.type === 'on_start')) {
          execNodeOnGraph(node.id, se.graph);
        }
      }
    }

    engine.renderer.beginFrame();
    engine.renderer.drawGrid();
    engine.renderer.drawOrigin();
    engine.renderer.endFrame();
    playInterval = setInterval(gameFrame, 1000 / 60);
  }

  function stopGame() {
    if (!isRunning) return;
    isRunning = false;
    clearInterval(playInterval);
    playInterval = null;
    engine.inputManager.stopGamepadPolling();
    engine.audio.stopAll();
    engine.physics.reset();
    for (const se of entityHierarchy.entities) {
      se._engineEntity = null;
    }
    document.getElementById('btn-play').classList.remove('active');
    document.getElementById('status-text').textContent = 'Stopped';
    output.log('Game stopped');
    editor.clearHighlights();
    engine.reset();
    graph.resetTimers();
    for (const se of entityHierarchy.entities) {
      if (se.graph && se.graph.resetTimers) se.graph.resetTimers();
    }
    engine.renderer.beginFrame();
    engine.renderer.drawGrid();
    engine.renderer.drawOrigin();
    engine.renderer.endFrame();
  }

  function stepGame() {
    if (isRunning) return;
    engine.deltaTime = 1 / 60;
    engine.time += engine.deltaTime;
    editor.clearHighlights();
    for (const node of graph.nodes.filter(n => n.type === 'on_update')) execNode(node.id);
    for (const se of entityHierarchy.entities) {
      if (se.graph && se.graph.nodes) {
        for (const node of se.graph.nodes.filter(n => n.type === 'on_update')) {
          execNodeOnGraph(node.id, se.graph);
        }
      }
    }
    engine.entities.update(engine.deltaTime);
    engine.renderer.beginFrame();
    engine.renderer.drawGrid();
    engine.renderer.drawOrigin();
    for (const ent of engine.entities.entities) {
      if (ent.layer === 'world') engine.renderer.drawEntity(ent);
    }
    engine.renderer.endFrame();
    engine.renderer.drawHUD(engine.entities.entities);
    editor.renderConnections();
    minimap.render();
  }

  // ===== TOOLBAR =====
  document.getElementById('btn-play').addEventListener('click', startGame);
  document.getElementById('btn-stop').addEventListener('click', stopGame);
  document.getElementById('btn-step').addEventListener('click', stepGame);

  // ===== SAVE / LOAD =====
  function getProjectData() {
    const entityData = entityHierarchy.getData();
    for (const e of entityData) {
      const ent = entityHierarchy.getEntity(e.id);
      if (ent) e.graph = ent.graph;
    }
    return createSaveData(graph, projectSettings.getData(), assets.getAssets(), entityData);
  }

  function loadProjectData(data) {
    try {
      const d = typeof data === 'string' ? JSON.parse(data) : data;
      const migrated = migrateSaveData(d);
      if (!migrated) throw new Error('Invalid save data');
      stopGame();
      editor.clearAll();
      graph.nodes = migrated.nodes || [];
      graph.connections = migrated.connections || [];
      graph.nextNodeId = migrated.nextNodeId || 0;
      savedNodes = graph.nodes;
      savedConnections = graph.connections;
      savedNextNodeId = graph.nextNodeId;
      activeGraphTarget = 'scene';
      activeEntityId = null;
      if (migrated.sceneEntities) {
        entityHierarchy.setData(migrated.sceneEntities);
      } else {
        entityHierarchy.setData([]);
      }
      if (migrated.settings) { projectSettings.setData(migrated.settings); }
      if (migrated.assets) { assets.setAssets(migrated.assets); }
      editor.rebuildAll();
      output.log(`Project loaded (format v${migrated.version})`);
      document.getElementById('status-text').textContent = 'Project loaded';
    } catch (e) {
      output.error('Load error: ' + e.message);
      document.getElementById('status-text').textContent = 'Load error: ' + e.message;
    }
  }

  async function saveProject() {
    if (window.electronAPI) {
      const result = await window.electronAPI.saveProject(getProjectData());
      if (result.success) {
        document.getElementById('status-text').textContent = 'Saved: ' + result.path;
        output.log('Saved: ' + result.path);
        launcher.addRecent(projectSettings.settings.projectName, result.path);
      }
    } else {
      const blob = new Blob([JSON.stringify(getProjectData(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (projectSettings.settings.projectName || 'nodeify-project') + '.nodeify';
      a.click();
      document.getElementById('status-text').textContent = 'Saved';
    }
  }

  async function loadProject() {
    if (window.electronAPI) {
      const result = await window.electronAPI.loadProject();
      if (result.success) {
        loadProjectData(result.data);
        if (result.path) launcher.addRecent(projectSettings.settings.projectName, result.path);
      }
    } else {
      document.getElementById('file-input').click();
    }
  }

  async function exportProject() {
    exportManager.showSettings(async (exportSettings) => {
      const projectData = getProjectData();
      if (exportSettings.consumerProduct) {
        if (window.electronAPI) {
          const result = await window.electronAPI.exportGame({
            projectData,
            settings: { ...projectSettings.getData(), ...exportSettings },
          });
          if (result.success) {
            document.getElementById('status-text').textContent = 'Exported: ' + result.path;
            output.log('Exported game to: ' + result.path);
          } else if (result.error) {
            output.log('Export failed: ' + result.error);
          }
        } else {
          const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = (projectSettings.settings.projectName || 'nodeify-export') + '.nodeify';
          a.click();
        }
      } else if (exportSettings.includeDevCopy) {
        if (window.electronAPI) {
          const result = await window.electronAPI.exportJson(projectData);
          if (result.success) {
            document.getElementById('status-text').textContent = 'Dev copy exported: ' + result.path;
            output.log('Exported dev copy: ' + result.path);
          }
        } else {
          const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = (projectSettings.settings.projectName || 'nodeify-export') + '.json';
          a.click();
        }
      }
    });
  }

  async function exportJson() {
    if (window.electronAPI) {
      const result = await window.electronAPI.exportJson(getProjectData());
      if (result.success) {
        document.getElementById('status-text').textContent = 'Exported: ' + result.path;
        output.log('Exported JSON: ' + result.path);
      }
    } else {
      const blob = new Blob([JSON.stringify(getProjectData(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (projectSettings.settings.projectName || 'nodeify-export') + '.json';
      a.click();
    }
  }

  document.getElementById('btn-save').addEventListener('click', saveProject);
  document.getElementById('btn-load').addEventListener('click', loadProject);
  document.getElementById('btn-export').addEventListener('click', exportProject);

  document.getElementById('file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      loadProjectData(ev.target.result);
      launcher.addRecent(file.name.replace(/\.[^.]+$/, ''), file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // ===== MENU ACTIONS =====
  window.addEventListener('menu-action', (e) => {
    const action = e.detail.action;
    switch (action) {
      case 'new':
        if (confirm('Create new project? Unsaved changes will be lost.')) {
          stopGame(); editor.clearAll(); graph.nodes = []; graph.connections = []; graph.nextNodeId = 0;
          groups = []; comments = []; undoManager.clear(); selection.deselectAll();
          entityHierarchy.clear();
          editor.rebuildAll(); output.log('New project created');
        }
        break;
      case 'open': loadProject(); break;
      case 'save': saveProject(); break;
      case 'saveAs': saveProject(); break;
      case 'export': exportJson(); break;
      case 'import': document.getElementById('file-input').click(); break;
      case 'undo': undoManager.undo(); editor.renderConnections(); editor._updatePortStates(); output.log('Undo'); break;
      case 'redo': undoManager.redo(); editor.renderConnections(); editor._updatePortStates(); output.log('Redo'); break;
      case 'cut': doCut(); break;
      case 'copy': doCopy(); break;
      case 'paste': doPaste(); break;
      case 'delete': doDelete(); break;
      case 'selectAll': selection.selectAll(); break;
      case 'duplicate': doDuplicate(); break;
      case 'findReplace': findReplace.show(); break;
      case 'zoomIn': editor.zoom = Math.min(4, editor.zoom * 1.2); editor._updateAllPositions(); editor.renderConnections(); break;
      case 'zoomOut': editor.zoom = Math.max(0.2, editor.zoom / 1.2); editor._updateAllPositions(); editor.renderConnections(); break;
      case 'zoomReset': editor.zoom = 1; editor.panX = 0; editor.panY = 0; editor._updateAllPositions(); editor.renderConnections(); break;
      case 'toggleGrid': toggleGrid(); break;
      case 'snapGrid': toggleSnap(); break;
      case 'toggleMinimap': minimap.toggle(); break;
      case 'togglePalette': docking.togglePanel('palette-panel'); menuBar.setCheckState('togglePalette', document.getElementById('palette-panel')?.style.display !== 'none'); break;
      case 'toggleInspector': docking.togglePanel('right-dock'); break;
      case 'toggleGameView': docking.togglePanel('game'); break;
      case 'toggleAssets': docking.togglePanel('assets'); break;
      case 'toggleOutput': docking.togglePanel('output'); break;
      case 'play': startGame(); break;
      case 'stop': stopGame(); break;
      case 'step': stepGame(); break;
      case 'reload': stopGame(); startGame(); break;
      case 'projectSettings': projectSettings.show(); break;
      case 'exportProject': exportProject(); break;
      case 'shortcuts': shortcutsEditor.show(); break;
      case 'tileMapEditor': tileMapEditor.showEditor((map) => { output.log('Tile map updated: ' + map.name); }); break;
      case 'animationTimeline': animationTimeline.showEditor((anims) => { output.log('Animations saved: ' + Object.keys(anims).length + ' animations'); }); break;
      case 'checkUpdates':
        if (window.electronAPI) {
          output.log('Checking for updates...');
          window.electronAPI.checkForUpdates();
        } else {
          output.log('Auto-updates not available outside Electron');
        }
        break;
      case 'about': showAboutDialog(); break;
    }
  });

  // ===== KEYBOARD SHORTCUTS =====
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 'z') { e.preventDefault(); undoManager.undo(); editor.renderConnections(); editor._updatePortStates(); }
    else if (ctrl && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) { e.preventDefault(); undoManager.redo(); editor.renderConnections(); editor._updatePortStates(); }
    else if (ctrl && e.key === 'c') { e.preventDefault(); doCopy(); }
    else if (ctrl && e.key === 'x') { e.preventDefault(); doCut(); }
    else if (ctrl && e.key === 'v') { e.preventDefault(); doPaste(); }
    else if (ctrl && e.key === 'd') { e.preventDefault(); doDuplicate(); }
    else if (ctrl && e.key === 's') { e.preventDefault(); saveProject(); }
    else if (ctrl && e.shiftKey && e.key === 'S') { e.preventDefault(); saveProject(); }
    else if (ctrl && e.key === 'o') { e.preventDefault(); loadProject(); }
    else if (ctrl && e.key === 'h') { e.preventDefault(); findReplace.show(); }
    else if (ctrl && e.key === 'Enter') { e.preventDefault(); isRunning ? stopGame() : startGame(); }
    else if (ctrl && e.key === '.') { e.preventDefault(); stopGame(); }
    else if (ctrl && e.key === ']') { e.preventDefault(); stepGame(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (document.activeElement === document.body || document.activeElement === editor.container) { e.preventDefault(); doDelete(); }
    }
    else if (e.key === 'f' && !ctrl && document.activeElement === document.body) { e.preventDefault(); frameSelected(); }
    else if (e.key === 'g' && !ctrl && document.activeElement === document.body) { e.preventDefault(); toggleSnap(); }
    else if (ctrl && e.key === 'g') { e.preventDefault(); toggleGrid(); }
    else if (ctrl && e.key === '=') { e.preventDefault(); editor.zoom = Math.min(4, editor.zoom * 1.2); editor._updateAllPositions(); editor.renderConnections(); }
    else if (ctrl && e.key === '-') { e.preventDefault(); editor.zoom = Math.max(0.2, editor.zoom / 1.2); editor._updateAllPositions(); editor.renderConnections(); }
    else if (ctrl && e.key === '0') { e.preventDefault(); editor.zoom = 1; editor.panX = 0; editor.panY = 0; editor._updateAllPositions(); editor.renderConnections(); }
    else if (e.key === 'Escape') { selection.deselectAll(); contextMenu.hide(); nodeSearch.hide(); findReplace.hide(); shortcutsEditor.hide(); }
  });

  // ===== ZOOM DISPLAY =====
  setInterval(() => {
    document.getElementById('zoom-level').textContent = Math.round(editor.zoom * 100) + '%';
  }, 200);

  // ===== CONSOLE HIJACK FOR OUTPUT =====
  const _origLog = console.log;
  const _origWarn = console.warn;
  const _origError = console.error;

  function hijackConsole() {
    console.log = (...args) => { output.log(args.join(' ')); _origLog.apply(console, args); };
    console.warn = (...args) => { output.warn(args.join(' ')); _origWarn.apply(console, args); };
    console.error = (...args) => { output.error(args.join(' ')); _origError.apply(console, args); };
  }
  function restoreConsole() {
    console.log = _origLog; console.warn = _origWarn; console.error = _origError;
  }

  // ===== LAUNCHER =====
  function handleLauncherAction(action, data) {
    switch (action) {
      case 'new':
        stopGame(); editor.clearAll(); graph.nodes = []; graph.connections = []; graph.nextNodeId = 0;
        undoManager.clear(); entityHierarchy.clear(); editor.rebuildAll(); output.log('New project created');
        break;
      case 'open': loadProject(); break;
      case 'import': document.getElementById('file-input').click(); break;
      case 'open-recent':
        if (data && data.path) {
          output.log('Opening recent: ' + data.path);
          if (window.electronAPI) {
            window.electronAPI.loadProject().then(result => {
              if (result.success) { loadProjectData(result.data); launcher.addRecent(data.name, data.path); }
            });
          }
        }
        break;
      case 'demo-platformer': createDemoPlatformer(); break;
      case 'demo-shooter': createDemoShooter(); break;
      case 'demo-particles': createDemoParticles(); break;
    }
  }

  // ===== DEMOS =====
  function createDemoPlatformer() {
    editor.clearAll(); graph.nodes = []; graph.connections = []; graph.nextNodeId = 0; entityHierarchy.clear();
    const n = (type, x, y, props) => graph.addNode(type, x, y, props || {});
    const c = (fn, fp, tn, tp) => graph.addConnection(fn, fp, tn, tp);

    const onStart = n('on_start', 60, 40);
    const setBg = n('set_background', 60, 160, { color: '#0d1117' });
    const player = n('create_entity', 60, 300, { shape: 'rectangle', width: 40, height: 40, color: '#58a6ff', name: 'player' });
    const tagP = n('add_tag', 60, 460, { tag: 'player' });
    const label = n('create_text', 380, 40, { color: '#8b949e', fontSize: 14, name: 'info' });
    c(onStart.id, 0, setBg.id, 0); c(setBg.id, 0, player.id, 0); c(player.id, 0, tagP.id, 0); c(player.id, 1, tagP.id, 1);

    const onUpdate = n('on_update', 600, 40);
    const getEnt = n('get_entity', 600, 160, { name: 'player' });
    const dirs = [
      { key: 'd', x: 820, label: 'Right', dx: 3, dy: 0 },
      { key: 'a', x: 820, label: 'Left', dx: -3, dy: 0 },
      { key: 'w', x: 820, label: 'Up', dx: 0, dy: -3 },
      { key: 's', x: 820, label: 'Down', dx: 0, dy: 3 },
    ];
    let yOff = 140;
    for (const dir of dirs) {
      const kd = n('is_key_down', 600, yOff, { key: dir.key });
      const ie = n('if_else', 760, yOff);
      const mv = n('move', 940, yOff);
      const vx = n('number', 880, yOff + 30, { value: dir.dx });
      const vy = n('number', 880, yOff + 60, { value: dir.dy });
      const bn = n('bounce_screen', 1120, yOff);
      c(onUpdate.id, 0, ie.id, 0); c(kd.id, 0, ie.id, 1);
      c(ie.id, 0, mv.id, 0); c(getEnt.id, 0, mv.id, 1);
      c(vx.id, 0, mv.id, 2); c(vy.id, 0, mv.id, 3);
      c(mv.id, 0, bn.id, 0); c(getEnt.id, 0, bn.id, 1);
      yOff += 140;
    }
    c(onStart.id, 0, label.id, 0); c(label.id, 1, getEnt.id, 0);

    for (const node of graph.nodes) editor.addNodeElement(node);
    editor.renderConnections();
    editor._updatePortStates();
    minimap.render();
    output.log('Demo: Platformer loaded');
  }

  function createDemoShooter() {
    editor.clearAll(); graph.nodes = []; graph.connections = []; graph.nextNodeId = 0; entityHierarchy.clear();
    const n = (type, x, y, props) => graph.addNode(type, x, y, props || {});
    const c = (fn, fp, tn, tp) => graph.addConnection(fn, fp, tn, tp);
    const onStart = n('on_start', 60, 40);
    const setBg = n('set_background', 60, 160, { color: '#1a1a2e' });
    const player = n('create_entity', 60, 300, { shape: 'circle', width: 30, height: 30, color: '#e94560', name: 'player' });
    c(onStart.id, 0, setBg.id, 0); c(setBg.id, 0, player.id, 0); c(player.id, 0, onStart.id, 0);
    for (const node of graph.nodes) editor.addNodeElement(node);
    editor.renderConnections();
    minimap.render();
    output.log('Demo: Top-Down Shooter loaded');
  }

  function createDemoParticles() {
    editor.clearAll(); graph.nodes = []; graph.connections = []; graph.nextNodeId = 0; entityHierarchy.clear();
    const n = (type, x, y, props) => graph.addNode(type, x, y, props || {});
    const c = (fn, fp, tn, tp) => graph.addConnection(fn, fp, tn, tp);
    const onStart = n('on_start', 60, 40);
    const setBg = n('set_background', 60, 160, { color: '#0f0f23' });
    c(onStart.id, 0, setBg.id, 0);
    for (const node of graph.nodes) editor.addNodeElement(node);
    editor.renderConnections();
    minimap.render();
    output.log('Demo: Particle Effects loaded');
  }

  // ===== DIALOGS =====
  function showShortcutsDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const shortcuts = [
      ['Ctrl+Z', 'Undo'], ['Ctrl+Y', 'Redo'], ['Ctrl+C', 'Copy'], ['Ctrl+X', 'Cut'],
      ['Ctrl+V', 'Paste'], ['Ctrl+D', 'Duplicate'], ['Ctrl+S', 'Save'], ['Ctrl+O', 'Open'],
      ['Ctrl+Enter', 'Play/Stop'], ['Ctrl+.', 'Stop'], ['Ctrl+]', 'Step'],
      ['Delete', 'Delete selected'], ['F', 'Frame selected'], ['G', 'Toggle snap'],
      ['Ctrl+G', 'Toggle grid'], ['Ctrl++/-', 'Zoom in/out'], ['Ctrl+0', 'Reset zoom'],
      ['Escape', 'Deselect/Close'], ['Double-click', 'Add node (search)'],
    ];
    overlay.innerHTML = `<div class="modal"><div class="modal-header"><span class="modal-title">Keyboard Shortcuts</span><button class="modal-close">&times;</button></div>
      <div class="modal-body">${shortcuts.map(([k, d]) => `<div class="settings-row"><label>${k}</label><span style="color:var(--text)">${d}</span></div>`).join('')}</div>
      <div class="modal-footer"><button class="modal-btn modal-btn-primary">OK</button></div></div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.modal-btn-primary').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  }

  function showAboutDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal"><div class="modal-header"><span class="modal-title">About Nodeify</span><button class="modal-close">&times;</button></div>
      <div class="modal-body" style="text-align:center;padding:20px">
        <div style="font-size:24px;font-weight:700;color:var(--accent);margin-bottom:8px">Nodeify</div>
        <div style="color:var(--text-dim);margin-bottom:4px">Visual Node-Based Game Engine</div>
        <div style="color:var(--text-dim);font-size:10px">Version ${window._nodeifyVersion || '1.0.4'}</div>
      </div>
      <div class="modal-footer"><button class="modal-btn modal-btn-primary">OK</button></div></div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.modal-btn-primary').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  }

  // ===== AUTO-UPDATER =====
  if (window.electronAPI) {
    window.electronAPI.onUpdateAvailable((info) => {
      output.log(`Update available: v${info.version}`);
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `<div class="modal"><div class="modal-header"><span class="modal-title">Update Available</span><button class="modal-close">&times;</button></div>
        <div class="modal-body" style="padding:20px">
          <div style="margin-bottom:12px;color:var(--text)">A new version of Nodeify is available.</div>
          <div style="color:var(--text-dim);font-size:12px;margin-bottom:4px">Version: ${info.version}</div>
          <div style="color:var(--text-dim);font-size:12px">The update will download in the background.</div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn modal-btn-secondary" id="update-later">Later</button>
          <button class="modal-btn modal-btn-primary" id="update-now">Update Now</button>
        </div></div>`;
      document.body.appendChild(overlay);
      overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
      document.getElementById('update-later').addEventListener('click', () => overlay.remove());
      document.getElementById('update-now').addEventListener('click', () => {
        overlay.remove();
        output.log('Downloading update...');
        const statusText = document.getElementById('status-text');
        statusText.textContent = 'Downloading update...';
        window.electronAPI.downloadUpdate();
      });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    });
    window.electronAPI.onUpdateDownloaded((info) => {
      const statusText = document.getElementById('status-text');
      statusText.textContent = `Update v${info.version} ready \u2014 Click to restart`;
      statusText.style.color = 'var(--accent)';
      statusText.style.cursor = 'pointer';
      statusText.onclick = () => window.electronAPI.installUpdate();
      output.log(`Update v${info.version} downloaded. Click status bar to restart.`);
    });
    window.electronAPI.onUpdateError((msg) => {
      output.log('Update check failed: ' + msg);
    });
  }

  // ===== PLAYER MODE =====
  if (window.electronAPI && window.electronAPI.onPlayerMode) {
    window.electronAPI.onPlayerMode((gameData) => {
      document.querySelectorAll('.dock-panel, .menu-bar, .toolbar, #status-bar').forEach(el => el.style.display = 'none');
      document.getElementById('game-canvas').style.width = '100vw';
      document.getElementById('game-canvas').style.height = '100vh';
      document.getElementById('game-canvas').style.position = 'fixed';
      document.getElementById('game-canvas').style.top = '0';
      document.getElementById('game-canvas').style.left = '0';
      document.getElementById('game-canvas').style.zIndex = '9999';
      document.querySelector('.main-layout').style.display = 'block';

      graph.nodes = (gameData.nodes || []).map(n => ({ ...n }));
      graph.connections = (gameData.connections || []).map(c => ({ ...c }));
      graph.nextNodeId = gameData.nextNodeId || graph.nodes.length;
      if (gameData.settings && gameData.settings.resolution) {
        const [w, h] = gameData.settings.resolution.split('x').map(Number);
        if (w && h) { engine.renderer.canvas.width = w; engine.renderer.canvas.height = h; }
      }
      if (gameData.settings && gameData.settings.background) {
        engine.renderer.scene.background = gameData.settings.background;
      }
      startGame();
    });
  }

  // ===== STARTUP =====
  (async () => {
    if (window.electronAPI && window.electronAPI.getVersion) {
      try {
        const v = await window.electronAPI.getVersion();
        window._nodeifyVersion = v;
        document.getElementById('version-text').textContent = `Nodeify v${v}`;
      } catch {}
    }
    if (!window._nodeifyVersion) window._nodeifyVersion = '1.0.5';
    document.getElementById('version-text').textContent = `Nodeify v${window._nodeifyVersion}`;
    output.log(`Nodeify v${window._nodeifyVersion} ready`);
  })();

  const savedTheme = localStorage.getItem('nodeify_theme');
  if (savedTheme) themeManager.apply(savedTheme);

  buildPalette();
  engine.renderer.beginFrame();
  engine.renderer.drawGrid();
  engine.renderer.drawOrigin();
  engine.renderer.endFrame();

  const showLauncher = localStorage.getItem('nodeify_show_launcher') !== 'false';
  if (showLauncher) {
    launcher.show();
  } else {
    createDemoPlatformer();
  }
})();
