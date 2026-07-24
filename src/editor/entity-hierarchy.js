class EntityHierarchy {
  constructor(container, contextMenu, onEntitySelect) {
    this.container = container;
    this.entities = [];
    this.selectedId = null;
    this.onEntitySelect = onEntitySelect || (() => {});
    this.onEntityChange = null;
    this.onEditGraph = null;
    this.nextId = 1;
    this.contextMenu = contextMenu;
    this._build();
  }

  _build() {
    this.container.innerHTML = '';
    const toolbar = document.createElement('div');
    toolbar.className = 'entity-toolbar';
    toolbar.innerHTML = `
      <button class="entity-add-btn" title="Add Entity">+ Add</button>
      <button class="entity-add-btn" title="Add Empty">+ Empty</button>
      <button class="entity-scene-btn" title="Edit Scene Script">Scene</button>
    `;
    this.container.appendChild(toolbar);

    this.listEl = document.createElement('div');
    this.listEl.className = 'entity-list';
    this.container.appendChild(this.listEl);

    toolbar.querySelector('.entity-add-btn').addEventListener('click', () => this.addEntity('rectangle'));
    toolbar.querySelectorAll('.entity-add-btn')[1].addEventListener('click', () => this.addEntity('empty'));
    toolbar.querySelector('.entity-scene-btn').addEventListener('click', () => {
      this.selectEntity(null);
      if (this.onEditScene) this.onEditScene();
    });
  }

  addEntity(shape, props = {}) {
    const id = this.nextId++;
    const entity = {
      id,
      name: props.name || `Entity ${id}`,
      shape: shape === 'empty' ? 'rectangle' : shape,
      x: props.x || 100,
      y: props.y || 100,
      width: props.width || 64,
      height: props.height || 64,
      color: props.color || '#4a9eff',
      tags: props.tags || [],
      visible: true,
      opacity: 1,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      velocityX: 0,
      velocityY: 0,
      layer: 'world',
      dimension: '2d',
      z: 0,
      depth: 64,
      fontSize: 16,
      text: '',
      border: false,
      borderColor: '#ffffff',
      borderWidth: 1,
      image: '',
      graphAttached: false,
      graph: { nodes: [], connections: [], nextNodeId: 0 },
      _engineEntity: null,
    };
    this.entities.push(entity);
    this._renderList();
    this.selectEntity(id);
    if (this.onEntityChange) this.onEntityChange();
    return entity;
  }

  removeEntity(id) {
    this.entities = this.entities.filter(e => e.id !== id);
    if (this.selectedId === id) {
      this.selectedId = null;
      this.onEntitySelect(null);
    }
    this._renderList();
    if (this.onEntityChange) this.onEntityChange();
  }

  duplicateEntity(id) {
    const src = this.getEntity(id);
    if (!src) return;
    const clone = JSON.parse(JSON.stringify(src));
    delete clone._engineEntity;
    clone.name = src.name + ' Copy';
    clone.x += 20;
    clone.y += 20;
    const newId = this.nextId++;
    clone.id = newId;
    this.entities.push(clone);
    this._renderList();
    this.selectEntity(newId);
    if (this.onEntityChange) this.onEntityChange();
    return clone;
  }

  renameEntity(id, newName) {
    const ent = this.getEntity(id);
    if (ent) {
      ent.name = newName;
      this._renderList();
      if (this.onEntityChange) this.onEntityChange();
    }
  }

  attachGraph(id) {
    const ent = this.getEntity(id);
    if (ent) {
      ent.graphAttached = true;
      this._renderList();
      if (this.onEntityChange) this.onEntityChange();
    }
  }

  detachGraph(id) {
    const ent = this.getEntity(id);
    if (ent) {
      ent.graphAttached = false;
      ent.graph = { nodes: [], connections: [], nextNodeId: 0 };
      this._renderList();
      if (this.onEntityChange) this.onEntityChange();
    }
  }

  clear() {
    this.entities = [];
    this.selectedId = null;
    this.nextId = 1;
    this.onEntitySelect(null);
    this._renderList();
    if (this.onEntityChange) this.onEntityChange();
  }

  selectEntity(id) {
    this.selectedId = id;
    this._renderList();
    const entity = this.entities.find(e => e.id === id) || null;
    this.onEntitySelect(entity);
  }

  getEntity(id) {
    return this.entities.find(e => e.id === id) || null;
  }

  getSelected() {
    return this.entities.find(e => e.id === this.selectedId) || null;
  }

  _renderList() {
    this.listEl.innerHTML = '';
    for (const entity of this.entities) {
      const item = document.createElement('div');
      item.className = 'entity-item' + (entity.id === this.selectedId ? ' selected' : '');
      item.dataset.entityId = entity.id;

      const shapeIcon = entity.shape === 'circle' ? '&#9679;' :
                        entity.shape === 'triangle' ? '&#9650;' :
                        entity.shape === 'text' ? 'T' : '&#9632;';
      const graphIndicator = entity.graphAttached
        ? '<span class="entity-graph-indicator active" title="Graph attached">&#9670;</span>'
        : '<span class="entity-graph-indicator" title="No graph">&#9671;</span>';

      item.innerHTML = `
        <span class="entity-icon" style="color:${entity.color}">${shapeIcon}</span>
        <span class="entity-name">${entity.name}</span>
        ${graphIndicator}
      `;

      item.addEventListener('click', (e) => {
        if (e.target.closest('.entity-remove-btn')) return;
        this.selectEntity(entity.id);
      });

      item.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (entity.graphAttached && this.onEditGraph) {
          this.onEditGraph(entity);
        }
      });

      item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectEntity(entity.id);
        this._showContextMenu(e.clientX, e.clientY, entity);
      });

      this.listEl.appendChild(item);
    }

    if (!this.entities.length) {
      const empty = document.createElement('div');
      empty.className = 'entity-empty-msg';
      empty.textContent = 'No entities. Click + to add.';
      this.listEl.appendChild(empty);
    }
  }

  _showContextMenu(x, y, entity) {
    if (!this.contextMenu) return;
    const items = [
      { label: 'Edit Graph', icon: '&#9670;', disabled: !entity.graphAttached, action: () => {
        if (this.onEditGraph) this.onEditGraph(entity);
      }},
      { type: 'separator' },
      { label: 'Rename', icon: '&#9998;', action: () => {
        const name = prompt('Rename entity:', entity.name);
        if (name && name.trim()) this.renameEntity(entity.id, name.trim());
      }},
      { label: 'Duplicate', icon: '&#10697;', action: () => this.duplicateEntity(entity.id) },
      { type: 'separator' },
      ...(!entity.graphAttached ? [
        { label: 'Attach Graph', icon: '&#9670;', action: () => {
          this.attachGraph(entity.id);
          if (this.onEditGraph) this.onEditGraph(entity);
        }},
      ] : [
        { label: 'Detach Graph', icon: '&#10005;', action: () => this.detachGraph(entity.id) },
      ]),
      { type: 'separator' },
      { label: 'Delete', icon: '&#128465;', action: () => this.removeEntity(entity.id) },
    ];
    this.contextMenu.show(x, y, items);
  }

  setData(entities) {
    this.entities = entities || [];
    this.nextId = this.entities.reduce((max, e) => Math.max(max, e.id + 1), 1);
    this.selectedId = null;
    this._renderList();
  }

  getData() {
    return this.entities.map(e => ({
      id: e.id,
      name: e.name,
      shape: e.shape,
      x: e.x,
      y: e.y,
      width: e.width,
      height: e.height,
      color: e.color,
      tags: e.tags,
      visible: e.visible,
      opacity: e.opacity,
      rotation: e.rotation,
      scaleX: e.scaleX,
      scaleY: e.scaleY,
      velocityX: e.velocityX,
      velocityY: e.velocityY,
      layer: e.layer,
      dimension: e.dimension,
      z: e.z,
      depth: e.depth,
      fontSize: e.fontSize,
      text: e.text,
      border: e.border,
      borderColor: e.borderColor,
      borderWidth: e.borderWidth,
      image: e.image,
      graphAttached: e.graphAttached,
      graph: e.graph,
    }));
  }
}
