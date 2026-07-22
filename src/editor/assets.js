class AssetBrowser {
  constructor(container) {
    this.container = container;
    this.assets = [];
    this.onSelect = null;
    this._build();
  }

  _build() {
    this.container.innerHTML = '';
    const toolbar = document.createElement('div');
    toolbar.className = 'asset-toolbar';
    toolbar.innerHTML = `
      <input type="text" class="asset-search" placeholder="Filter assets..." autocomplete="off">
      <button class="asset-add-btn" title="Import Asset">+</button>
      <button class="asset-refresh-btn" title="Refresh">&#8635;</button>
    `;
    this.container.appendChild(toolbar);

    const grid = document.createElement('div');
    grid.className = 'asset-grid';
    this.container.appendChild(grid);
    this.grid = grid;

    toolbar.querySelector('.asset-search').addEventListener('input', (e) => this._filter(e.target.value));
    toolbar.querySelector('.asset-add-btn').addEventListener('click', () => this._importAsset());
    toolbar.querySelector('.asset-refresh-btn').addEventListener('click', () => this.refresh());
  }

  addAsset(asset) {
    this.assets.push(asset);
    this._renderGrid();
  }

  removeAsset(id) {
    this.assets = this.assets.filter(a => a.id !== id);
    this._renderGrid();
  }

  refresh() {
    this._renderGrid();
  }

  _renderGrid(filter = '') {
    this.grid.innerHTML = '';
    const f = filter.toLowerCase();
    const filtered = f ? this.assets.filter(a => a.name.toLowerCase().includes(f)) : this.assets;

    if (filtered.length === 0) {
      this.grid.innerHTML = '<div class="asset-empty">No assets. Click + to import.</div>';
      return;
    }

    for (const asset of filtered) {
      const item = document.createElement('div');
      item.className = 'asset-item';
      item.dataset.id = asset.id;

      const thumb = document.createElement('div');
      thumb.className = 'asset-thumb';
      if (asset.type === 'image' && asset.dataUrl) {
        const img = document.createElement('img');
        img.src = asset.dataUrl;
        thumb.appendChild(img);
      } else {
        thumb.innerHTML = this._getIcon(asset.type);
      }
      item.appendChild(thumb);

      const name = document.createElement('div');
      name.className = 'asset-name';
      name.textContent = asset.name;
      item.appendChild(name);

      item.addEventListener('click', () => {
        this.grid.querySelectorAll('.asset-item').forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        if (this.onSelect) this.onSelect(asset);
      });

      item.addEventListener('dblclick', () => {
        if (this.onDoubleClick) this.onDoubleClick(asset);
      });

      this.grid.appendChild(item);
    }
  }

  _getIcon(type) {
    switch (type) {
      case 'image': return '<span class="asset-icon-img">&#128444;</span>';
      case 'audio': return '<span class="asset-icon-audio">&#127925;</span>';
      case 'scene': return '<span class="asset-icon-scene">&#9633;</span>';
      case 'script': return '<span class="asset-icon-script">&#9998;</span>';
      default: return '<span class="asset-icon-default">&#128196;</span>';
    }
  }

  _filter(query) {
    this._renderGrid(query);
  }

  _importAsset() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,audio/*,.json,.nodeify';
    input.multiple = true;
    input.addEventListener('change', (e) => {
      for (const file of e.target.files) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const type = file.type.startsWith('image/') ? 'image' :
                       file.type.startsWith('audio/') ? 'audio' : 'file';
          this.addAsset({
            id: 'asset_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            name: file.name,
            type,
            size: file.size,
            dataUrl: type === 'image' ? ev.target.result : null,
            path: file.name,
          });
        };
        if (file.type.startsWith('image/')) reader.readAsDataURL(file);
        else reader.readAsText(file);
      }
    });
    input.click();
  }

  getAssets() { return [...this.assets]; }
  setAssets(assets) { this.assets = assets || []; this._renderGrid(); }
}

class OutputPanel {
  constructor(container) {
    this.container = container;
    this.entries = [];
    this._build();
  }

  _build() {
    this.container.innerHTML = '';
    const toolbar = document.createElement('div');
    toolbar.className = 'output-toolbar';
    toolbar.innerHTML = `
      <button class="output-clear-btn" title="Clear">Clear</button>
      <label class="output-toggle"><input type="checkbox" checked> Auto-scroll</label>
    `;
    this.container.appendChild(toolbar);

    this.logEl = document.createElement('div');
    this.logEl.className = 'output-log';
    this.container.appendChild(this.logEl);

    this.autoScroll = true;
    toolbar.querySelector('.output-clear-btn').addEventListener('click', () => this.clear());
    toolbar.querySelector('input[type="checkbox"]').addEventListener('change', (e) => { this.autoScroll = e.target.checked; });
  }

  log(message, level = 'info') {
    const entry = document.createElement('div');
    entry.className = `output-entry output-${level}`;
    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    entry.innerHTML = `<span class="output-time">${time}</span><span class="output-msg">${this._escape(message)}</span>`;
    this.logEl.appendChild(entry);
    this.entries.push({ message, level, time });

    if (this.autoScroll) this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  warn(message) { this.log(message, 'warn'); }
  error(message) { this.log(message, 'error'); }
  clear() { this.logEl.innerHTML = ''; this.entries = []; }

  _escape(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
}
