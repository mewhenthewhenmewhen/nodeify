class Minimap {
  constructor(editor, container) {
    this.editor = editor;
    this.container = container;
    this.canvas = null;
    this.ctx = null;
    this.visible = true;
    this.isDragging = false;
    this._build();
    this._setupEvents();
    this.render();
  }

  _build() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'minimap-canvas';
    this.canvas.width = 160;
    this.canvas.height = 120;
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
  }

  _setupEvents() {
    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this._navigateTo(e);
    });
    document.addEventListener('mousemove', (e) => {
      if (this.isDragging) this._navigateTo(e);
    });
    document.addEventListener('mouseup', () => { this.isDragging = false; });
  }

  _navigateTo(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width;
    const my = (e.clientY - rect.top) / rect.height;
    const graph = this.editor.graph;
    if (!graph.nodes.length) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + 160); maxY = Math.max(maxY, n.y + 60);
    }
    const pad = 100;
    const gx = minX - pad + mx * (maxX - minX + pad * 2);
    const gy = minY - pad + my * (maxY - minY + pad * 2);
    const containerRect = this.editor.container.getBoundingClientRect();
    this.editor.panX = containerRect.width / 2 - gx * this.editor.zoom;
    this.editor.panY = containerRect.height / 2 - gy * this.editor.zoom;
    this.editor._updateAllPositions();
    this.editor.renderConnections();
    this.render();
  }

  render() {
    if (!this.visible) return;
    const ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const graph = this.editor.graph;
    if (!graph.nodes.length) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + 160); maxY = Math.max(maxY, n.y + 60);
    }
    const pad = 100;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const gw = maxX - minX || 1, gh = maxY - minY || 1;
    const scale = Math.min(w / gw, h / gh);
    const ox = (w - gw * scale) / 2, oy = (h - gh * scale) / 2;

    for (const n of graph.nodes) {
      const cat = NODE_CATEGORIES[NODE_DEFS[n.type]?.category] || EXTENSION_CATEGORIES[EXTENSION_NODES[n.type]?.category];
      ctx.fillStyle = cat ? cat.color : '#666';
      ctx.fillRect(ox + (n.x - minX) * scale, oy + (n.y - minY) * scale, Math.max(4, 160 * scale), Math.max(2, 60 * scale));
    }

    const containerRect = this.editor.container.getBoundingClientRect();
    const vx = (-this.editor.panX / this.editor.zoom - minX) * scale + ox;
    const vy = (-this.editor.panY / this.editor.zoom - minY) * scale + oy;
    const vw = (containerRect.width / this.editor.zoom) * scale;
    const vh = (containerRect.height / this.editor.zoom) * scale;
    ctx.strokeStyle = '#4a9eff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, vy, vw, vh);
  }

  toggle() {
    this.visible = !this.visible;
    this.container.style.display = this.visible ? '' : 'none';
    if (this.visible) this.render();
  }
}
