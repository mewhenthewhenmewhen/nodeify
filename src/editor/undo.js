class UndoManager {
  constructor(maxHistory = 100) {
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = maxHistory;
  }

  execute(command) {
    command.execute();
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (!this.undoStack.length) return false;
    const cmd = this.undoStack.pop();
    cmd.undo();
    this.redoStack.push(cmd);
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    const cmd = this.redoStack.pop();
    cmd.execute();
    this.undoStack.push(cmd);
    return true;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }
  clear() { this.undoStack = []; this.redoStack = []; }
}

class AddNodeCommand {
  constructor(graph, editor, type, x, y, props) {
    this.graph = graph; this.editor = editor;
    this.type = type; this.x = x; this.y = y; this.props = props || {};
    this.nodeId = null;
  }
  execute() {
    const node = this.graph.addNode(this.type, this.x, this.y, { ...this.props });
    if (node) { this.nodeId = node.id; this.editor.addNodeElement(node); this.editor.renderConnections(); }
  }
  undo() {
    if (this.nodeId !== null) {
      this.editor.removeNodeElement(this.nodeId);
      this.graph.removeNode(this.nodeId);
      this.nodeId = null;
      this.editor.renderConnections();
    }
  }
}

class RemoveNodeCommand {
  constructor(graph, editor, nodeId) {
    this.graph = graph; this.editor = editor; this.nodeId = nodeId;
    this.snapshot = null;
    this.removedConns = [];
  }
  execute() {
    const node = this.graph.nodes.find(n => n.id === this.nodeId);
    if (!node) return;
    this.snapshot = { ...node, props: { ...node.props } };
    this.removedConns = this.graph.connections.filter(c => c.fromNode === this.nodeId || c.toNode === this.nodeId)
      .map(c => ({ ...c }));
    this.editor.removeNodeElement(this.nodeId);
    this.graph.removeNode(this.nodeId);
    this.editor.renderConnections();
  }
  undo() {
    if (!this.snapshot) return;
    const node = this.graph.addNode(this.snapshot.type, this.snapshot.x, this.snapshot.y, { ...this.snapshot.props });
    if (node) {
      node.id = this.snapshot.id;
      this.graph.nodes.push(node);
      this.editor.addNodeElement(node);
      for (const c of this.removedConns) this.graph.connections.push({ ...c });
      this.editor.renderConnections();
      this.editor._updatePortStates();
    }
  }
}

class MoveNodeCommand {
  constructor(node, oldX, oldY, newX, newY) {
    this.node = node; this.oldX = oldX; this.oldY = oldY; this.newX = newX; this.newY = newY;
  }
  execute() { this.node.x = this.newX; this.node.y = this.newY; }
  undo() { this.node.x = this.oldX; this.node.y = this.oldY; }
}

class AddConnectionCommand {
  constructor(graph, fromNode, fromPort, toNode, toPort) {
    this.graph = graph;
    this.fromNode = fromNode; this.fromPort = fromPort;
    this.toNode = toNode; this.toPort = toPort;
  }
  execute() { this.graph.addConnection(this.fromNode, this.fromPort, this.toNode, this.toPort); }
  undo() { this.graph.connections = this.graph.connections.filter(c => !(c.fromNode === this.fromNode && c.fromPort === this.fromPort && c.toNode === this.toNode && c.toPort === this.toPort)); }
}

class RemoveConnectionCommand {
  constructor(graph, fromNode, fromPort, toNode, toPort) {
    this.graph = graph;
    this.fromNode = fromNode; this.fromPort = fromPort;
    this.toNode = toNode; this.toPort = toPort;
  }
  execute() { this.graph.connections = this.graph.connections.filter(c => !(c.fromNode === this.fromNode && c.fromPort === this.fromPort && c.toNode === this.toNode && c.toPort === this.toPort)); }
  undo() { this.graph.connections.push({ fromNode: this.fromNode, fromPort: this.fromPort, toNode: this.toNode, toPort: this.toPort }); }
}

class BatchCommand {
  constructor(commands) { this.commands = commands; }
  execute() { for (const c of this.commands) c.execute(); }
  undo() { for (let i = this.commands.length - 1; i >= 0; i--) this.commands[i].undo(); }
}
