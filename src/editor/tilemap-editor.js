class TileMapEditor {
  constructor(container, renderer) {
    this.container = container;
    this.renderer = renderer;
    this.tileMaps = {};
    this.currentMap = null;
    this.selectedTile = 0;
    this.tileSize = 32;
    this.tileColors = ['#4a4a4a', '#5a5a5a', '#6a8a5a', '#8a6a4a', '#4a6a8a', '#8a4a6a', '#6a6a6a', '#3a3a3a'];
    this.isPainting = false;
    this.onChange = null;
  }

  createTileMap(name, width, height, tileSize) {
    this.tileSize = tileSize || 32;
    const tiles = [];
    for (let y = 0; y < height; y++) {
      tiles[y] = [];
      for (let x = 0; x < width; x++) {
        tiles[y][x] = -1;
      }
    }
    const tileMap = { name, width, height, tileSize: this.tileSize, tiles, entities: [] };
    this.tileMaps[name] = tileMap;
    this.currentMap = name;
    return tileMap;
  }

  paintTile(mapName, tileX, tileY, tileId) {
    const map = this.tileMaps[mapName || this.currentMap];
    if (!map) return;
    if (tileY >= 0 && tileY < map.height && tileX >= 0 && tileX < map.width) {
      map.tiles[tileY][tileX] = tileId;
    }
  }

  fillRect(mapName, startX, startY, endX, endY, tileId) {
    const map = this.tileMaps[mapName || this.currentMap];
    if (!map) return;
    const x0 = Math.max(0, Math.min(startX, endX));
    const y0 = Math.max(0, Math.min(startY, endY));
    const x1 = Math.min(map.width - 1, Math.max(startX, endX));
    const y1 = Math.min(map.height - 1, Math.max(startY, endY));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        map.tiles[y][x] = tileId;
      }
    }
  }

  clearTile(mapName, tileX, tileY) {
    this.paintTile(mapName, tileX, tileY, -1);
  }

  renderMap(mapName) {
    const map = this.tileMaps[mapName || this.currentMap];
    if (!map) return;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tileId = map.tiles[y][x];
        if (tileId >= 0) {
          const color = this.tileColors[tileId % this.tileColors.length];
          this.renderer.ctx.fillStyle = color;
          this.renderer.ctx.fillRect(
            x * map.tileSize, y * map.tileSize,
            map.tileSize - 1, map.tileSize - 1
          );
        }
      }
    }
  }

  renderToCanvas(canvas, mapName) {
    const map = this.tileMaps[mapName || this.currentMap];
    if (!map) return;

    canvas.width = map.width * map.tileSize;
    canvas.height = map.height * map.tileSize;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tileId = map.tiles[y][x];
        if (tileId >= 0) {
          ctx.fillStyle = this.tileColors[tileId % this.tileColors.length];
          ctx.fillRect(x * map.tileSize, y * map.tileSize, map.tileSize - 1, map.tileSize - 1);
        } else {
          ctx.strokeStyle = '#ffffff10';
          ctx.strokeRect(x * map.tileSize, y * map.tileSize, map.tileSize, map.tileSize);
        }
      }
    }
  }

  showEditor(callback) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const map = this.tileMaps[this.currentMap];
    const width = map ? map.width : 16;
    const height = map ? map.height : 16;

    overlay.innerHTML = `
      <div class="modal" style="min-width:500px">
        <div class="modal-header">
          <span class="modal-title">Tile Map Editor</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="padding:12px">
          <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">
            <div class="prop-group" style="flex:1;min-width:100px">
              <label class="prop-label">Width</label>
              <input type="number" class="prop-input" id="tilemap-w" value="${width}" min="1" max="128">
            </div>
            <div class="prop-group" style="flex:1;min-width:100px">
              <label class="prop-label">Height</label>
              <input type="number" class="prop-input" id="tilemap-h" value="${height}" min="1" max="128">
            </div>
            <div class="prop-group" style="flex:1;min-width:100px">
              <label class="prop-label">Tile Size</label>
              <input type="number" class="prop-input" id="tilemap-ts" value="${this.tileSize}" min="8" max="128">
            </div>
          </div>
          <div style="display:flex;gap:4px;margin-bottom:8px;flex-wrap:wrap" id="tile-palette">
            <span style="font-size:10px;color:var(--text-dim);align-self:center;margin-right:4px">Brush:</span>
            <button class="tile-brush-btn active" data-tile="-1" style="width:24px;height:24px;border:1px solid var(--border);background:transparent;color:var(--text-dim);cursor:pointer;border-radius:2px;font-size:10px" title="Eraser">X</button>
          </div>
          <div style="overflow:auto;max-height:400px;border:1px solid var(--border);border-radius:var(--radius)">
            <canvas id="tilemap-canvas" style="cursor:crosshair"></canvas>
          </div>
          <div style="display:flex;gap:4px;margin-top:8px">
            <button class="modal-btn" id="tilemap-clear">Clear All</button>
            <button class="modal-btn" id="tilemap-fill">Fill</button>
            <button class="modal-btn modal-btn-primary" id="tilemap-apply">Apply</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn modal-btn-cancel">Cancel</button>
          <button class="modal-btn modal-btn-primary" id="tilemap-save">Save & Close</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const tileCanvas = overlay.querySelector('#tilemap-canvas');
    const paletteEl = overlay.querySelector('#tile-palette');

    this.tileColors.forEach((color, i) => {
      const btn = document.createElement('button');
      btn.className = 'tile-brush-btn';
      btn.dataset.tile = i;
      btn.style.cssText = `width:24px;height:24px;border:1px solid var(--border);background:${color};cursor:pointer;border-radius:2px`;
      paletteEl.appendChild(btn);
    });

    let brush = this.selectedTile;
    paletteEl.querySelectorAll('.tile-brush-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        paletteEl.querySelectorAll('.tile-brush-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        brush = parseInt(btn.dataset.tile);
      });
    });

    const tw = parseInt(overlay.querySelector('#tilemap-w').value) || 16;
    const th = parseInt(overlay.querySelector('#tilemap-h').value) || 16;
    const ts = parseInt(overlay.querySelector('#tilemap-ts').value) || 32;

    if (!this.currentMap || !this.tileMaps[this.currentMap]) {
      this.createTileMap('default', tw, th, ts);
    }

    this.renderToCanvas(tileCanvas);

    tileCanvas.addEventListener('mousedown', (e) => {
      this.isPainting = true;
      const rect = tileCanvas.getBoundingClientRect();
      const tx = Math.floor((e.clientX - rect.left) / this.tileSize);
      const ty = Math.floor((e.clientY - rect.top) / this.tileSize);
      this.paintTile(null, tx, ty, brush);
      this.renderToCanvas(tileCanvas);
    });

    tileCanvas.addEventListener('mousemove', (e) => {
      if (!this.isPainting) return;
      const rect = tileCanvas.getBoundingClientRect();
      const tx = Math.floor((e.clientX - rect.left) / this.tileSize);
      const ty = Math.floor((e.clientY - rect.top) / this.tileSize);
      this.paintTile(null, tx, ty, brush);
      this.renderToCanvas(tileCanvas);
    });

    document.addEventListener('mouseup', () => { this.isPainting = false; });

    overlay.querySelector('#tilemap-clear').addEventListener('click', () => {
      const map = this.tileMaps[this.currentMap];
      if (map) {
        for (let y = 0; y < map.height; y++)
          for (let x = 0; x < map.width; x++)
            map.tiles[y][x] = -1;
        this.renderToCanvas(tileCanvas);
      }
    });

    overlay.querySelector('#tilemap-fill').addEventListener('click', () => {
      const map = this.tileMaps[this.currentMap];
      if (map) {
        this.fillRect(null, 0, 0, map.width - 1, map.height - 1, brush);
        this.renderToCanvas(tileCanvas);
      }
    });

    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.modal-btn-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    overlay.querySelector('#tilemap-save').addEventListener('click', () => {
      overlay.remove();
      if (callback) callback(this.tileMaps[this.currentMap]);
    });

    overlay.querySelector('#tilemap-apply').addEventListener('click', () => {
      if (callback) callback(this.tileMaps[this.currentMap]);
    });
  }

  getMapData(mapName) {
    const map = this.tileMaps[mapName || this.currentMap];
    if (!map) return null;
    return {
      name: map.name,
      width: map.width,
      height: map.height,
      tileSize: map.tileSize,
      tiles: map.tiles.map(row => [...row]),
    };
  }

  loadMapData(data) {
    if (!data) return;
    this.tileMaps[data.name] = {
      ...data,
      tiles: data.tiles.map(row => [...row]),
    };
    this.currentMap = data.name;
  }
}
