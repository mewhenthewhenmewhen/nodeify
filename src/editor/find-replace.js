class FindReplace {
  constructor(graph, editor) {
    this.graph = graph;
    this.editor = editor;
    this.overlay = null;
  }

  show() {
    if (this.overlay) this.overlay.remove();

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-overlay';
    this.overlay.innerHTML = `
      <div class="modal" style="min-width:420px">
        <div class="modal-header">
          <span class="modal-title">Find & Replace</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="padding:10px 14px">
          <div class="prop-group">
            <label class="prop-label">Find</label>
            <input type="text" class="prop-input" id="fr-find" placeholder="Search nodes by name, type, or property value..." autofocus>
          </div>
          <div class="prop-group">
            <label class="prop-label">Replace with</label>
            <input type="text" class="prop-input" id="fr-replace" placeholder="Replacement text">
          </div>
          <div class="prop-group">
            <label class="prop-label">Search in</label>
            <div style="display:flex;gap:12px;font-size:11px;color:var(--text)">
              <label style="display:flex;align-items:center;gap:4px;cursor:pointer">
                <input type="checkbox" id="fr-search-names" checked> Node names
              </label>
              <label style="display:flex;align-items:center;gap:4px;cursor:pointer">
                <input type="checkbox" id="fr-search-types" checked> Node types
              </label>
              <label style="display:flex;align-items:center;gap:4px;cursor:pointer">
                <input type="checkbox" id="fr-search-props" checked> Properties
              </label>
            </div>
          </div>
          <div id="fr-results" style="max-height:200px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius);background:var(--bg-0);display:none">
          </div>
          <div id="fr-count" style="font-size:10px;color:var(--text-dim);margin-top:4px;display:none"></div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn" id="fr-find-all">Find All</button>
          <button class="modal-btn" id="fr-replace-all">Replace All</button>
          <button class="modal-btn modal-btn-cancel">Cancel</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.overlay);

    const findInput = this.overlay.querySelector('#fr-find');
    const replaceInput = this.overlay.querySelector('#fr-replace');
    const resultsEl = this.overlay.querySelector('#fr-results');
    const countEl = this.overlay.querySelector('#fr-count');
    const searchNames = this.overlay.querySelector('#fr-search-names');
    const searchTypes = this.overlay.querySelector('#fr-search-types');
    const searchProps = this.overlay.querySelector('#fr-search-props');

    const search = () => {
      const query = findInput.value.toLowerCase().trim();
      if (!query) { resultsEl.style.display = 'none'; countEl.style.display = 'none'; return; }

      const results = [];
      const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };

      for (const node of this.graph.nodes) {
        const def = allDefs[node.type];
        let matched = false;
        let matchField = '';

        if (searchNames.checked) {
          const name = node.props.name || '';
          if (name.toLowerCase().includes(query)) {
            matched = true;
            matchField = `name="${name}"`;
          }
        }

        if (searchTypes.checked && def) {
          if (def.label.toLowerCase().includes(query) || node.type.includes(query)) {
            matched = true;
            matchField = matchField || `type="${node.type}"`;
          }
        }

        if (searchProps.checked) {
          for (const [key, val] of Object.entries(node.props)) {
            if (String(val).toLowerCase().includes(query)) {
              matched = true;
              matchField = matchField || `${key}="${val}"`;
              break;
            }
          }
        }

        if (matched) {
          results.push({ node, matchField, def });
        }
      }

      resultsEl.style.display = results.length ? 'block' : 'block';
      countEl.style.display = 'block';
      countEl.textContent = `${results.length} result${results.length !== 1 ? 's' : ''} found`;

      resultsEl.innerHTML = '';
      for (const { node, matchField, def } of results) {
        const item = document.createElement('div');
        item.className = 'ctx-menu-item';
        item.style.cssText = 'padding:4px 8px;font-size:10px';
        const cat = def ? NODE_CATEGORIES[def.category] : null;
        item.innerHTML = `
          <span style="width:6px;height:6px;border-radius:50%;background:${cat ? cat.color : '#666'};flex-shrink:0"></span>
          <span style="flex:1"><strong>${def ? def.label : node.type}</strong> <span style="color:var(--text-dim)">[${matchField}]</span></span>
          <span style="color:var(--text-dim);font-size:9px">ID:${node.id}</span>
        `;
        item.addEventListener('click', () => {
          this._focusNode(node);
        });
        resultsEl.appendChild(item);
      }
    };

    findInput.addEventListener('input', search);
    searchNames.addEventListener('change', search);
    searchTypes.addEventListener('change', search);
    searchProps.addEventListener('change', search);

    this.overlay.querySelector('#fr-find-all').addEventListener('click', search);

    this.overlay.querySelector('#fr-replace-all').addEventListener('click', () => {
      const query = findInput.value.toLowerCase().trim();
      const replacement = replaceInput.value;
      if (!query) return;

      let count = 0;
      const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };

      for (const node of this.graph.nodes) {
        if (searchNames.checked) {
          const name = node.props.name || '';
          if (name.toLowerCase().includes(query)) {
            node.props.name = name.replace(new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), replacement);
            count++;
          }
        }

        if (searchProps.checked) {
          for (const [key, val] of Object.entries(node.props)) {
            if (typeof val === 'string' && val.toLowerCase().includes(query)) {
              node.props[key] = val.replace(new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), replacement);
              count++;
            }
          }
        }
      }

      countEl.textContent = `${count} replacement${count !== 1 ? 's' : ''} made`;
      if (count > 0) {
        this.editor.rebuildAll();
        search();
      }
    });

    this.overlay.querySelector('.modal-close').addEventListener('click', () => this.hide());
    this.overlay.querySelector('.modal-btn-cancel').addEventListener('click', () => this.hide());
    this.overlay.addEventListener('click', (e) => { if (e.target === this.overlay) this.hide(); });

    findInput.focus();
  }

  _focusNode(node) {
    const el = this.editor.nodeElements[node.id];
    if (el) {
      const containerRect = this.editor.container.getBoundingClientRect();
      this.editor.panX = containerRect.width / 2 - (node.x + 70) * this.editor.zoom;
      this.editor.panY = containerRect.height / 2 - (node.y + 30) * this.editor.zoom;
      this.editor._updateAllPositions();
      this.editor.renderConnections();
      this.editor.selectNode(node.id);
    }
  }

  hide() {
    if (this.overlay) { this.overlay.remove(); this.overlay = null; }
  }
}
