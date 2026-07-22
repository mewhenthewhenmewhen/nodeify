class Clipboard {
  constructor(graph) {
    this.graph = graph;
    this.data = null;
  }

  copy(nodeIds) {
    if (!nodeIds.length) return;
    const ids = new Set(nodeIds);
    const nodes = this.graph.nodes.filter(n => ids.has(n.id)).map(n => ({
      ...n, props: { ...n.props },
      _origId: n.id,
    }));
    const connections = this.graph.connections.filter(c => ids.has(c.fromNode) && ids.has(c.toNode));
    this.data = { nodes, connections };
  }

  cut(nodeIds) {
    this.copy(nodeIds);
    const cmds = nodeIds.map(id => new RemoveNodeCommand(this.graph, window._nodeifyApp.editor, id));
    return new BatchCommand(cmds);
  }

  paste(offsetX = 20, offsetY = 20) {
    if (!this.data) return null;
    const idMap = {};
    const cmds = [];
    for (const n of this.data.nodes) {
      const newId = this.graph.nextNodeId++;
      idMap[n._origId] = newId;
      cmds.push(new AddNodeCommand(this.graph, window._nodeifyApp.editor, n.type, n.x + offsetX, n.y + offsetY, { ...n.props }));
    }
    return { batch: new BatchCommand(cmds), idMap };
  }

  duplicate(nodeIds) {
    return this.cut(nodeIds);
  }
}

class SelectionManager {
  constructor(graph, editor) {
    this.graph = graph;
    this.editor = editor;
    this.selectedIds = new Set();
    this.boxSelectStart = null;
    this.onSelectionChange = null;
  }

  select(id, additive = false) {
    if (!additive) this.deselectAll();
    if (this.selectedIds.has(id)) {
      if (additive) this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
    this._updateVisuals();
    if (this.onSelectionChange) this.onSelectionChange();
  }

  deselect(id) {
    this.selectedIds.delete(id);
    this._updateVisuals();
    if (this.onSelectionChange) this.onSelectionChange();
  }

  selectAll() {
    for (const n of this.graph.nodes) this.selectedIds.add(n.id);
    this._updateVisuals();
    if (this.onSelectionChange) this.onSelectionChange();
  }

  deselectAll() {
    this.selectedIds.clear();
    this._updateVisuals();
    if (this.onSelectionChange) this.onSelectionChange();
  }

  isSelected(id) { return this.selectedIds.has(id); }

  getSelectedNodes() {
    return this.graph.nodes.filter(n => this.selectedIds.has(n.id));
  }

  getSelectedIds() { return [...this.selectedIds]; }

  startBoxSelect(x, y) {
    this.boxSelectStart = { x, y };
  }

  updateBoxSelect(x, y) {
    if (!this.boxSelectStart) return [];
    const sx = Math.min(this.boxSelectStart.x, x);
    const sy = Math.min(this.boxSelectStart.y, y);
    const sw = Math.abs(x - this.boxSelectStart.x);
    const sh = Math.abs(y - this.boxSelectStart.y);

    const inBox = [];
    for (const n of this.graph.nodes) {
      const el = this.editor.nodeElements[n.id];
      if (!el) continue;
      const nr = el.getBoundingClientRect();
      const cr = this.editor.container.getBoundingClientRect();
      const nx = this.editor.panX + n.x * this.editor.zoom;
      const ny = this.editor.panY + n.y * this.editor.zoom;
      const nw = nr.width || 140;
      const nh = nr.height || 60;
      if (nx + nw > sx && nx < sx + sw && ny + nh > sy && ny < sy + sh) {
        inBox.push(n.id);
      }
    }
    return inBox;
  }

  endBoxSelect(x, y) {
    if (!this.boxSelectStart) return;
    const ids = this.updateBoxSelect(x, y);
    this.deselectAll();
    for (const id of ids) this.selectedIds.add(id);
    this.boxSelectStart = null;
    this._updateVisuals();
    if (this.onSelectionChange) this.onSelectionChange();
  }

  _updateVisuals() {
    for (const [id, el] of Object.entries(this.editor.nodeElements)) {
      el.classList.toggle('selected', this.selectedIds.has(parseInt(id)));
    }
  }
}
