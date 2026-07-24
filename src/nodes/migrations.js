const SAVE_VERSION = 5;

const MIGRATIONS = {
  1: (data) => {
    const migrated = { ...data };
    migrated.version = 2;
    if (migrated.nodes) {
      for (const node of migrated.nodes) {
        if (node.type === 'create_entity' && node.props && node.props.type && !node.props.shape) {
          node.props.shape = node.props.type;
          delete node.props.type;
        }
        if (!node.props) node.props = {};
        if (!node.inputs) node.inputs = [];
        if (!node.outputs) node.outputs = [];
      }
    }
    if (!migrated.connections) migrated.connections = [];
    if (!migrated.settings) {
      migrated.settings = {
        projectName: 'My Game',
        resolutionWidth: 800,
        resolutionHeight: 600,
        backgroundColor: '#1a1d23',
      };
    }
    migrated.version = 2;
    return migrated;
  },

  2: (data) => {
    const migrated = { ...data };
    if (migrated.nodes) {
      for (const node of migrated.nodes) {
        if (node.props) {
          if (node.type === 'create_entity' && node.props.color && !node.props.shape) {
            node.props.shape = 'rectangle';
          }
          if (!node.props.name && NODE_DEFS[node.type]?.props?.name) {
            node.props.name = NODE_DEFS[node.type].props.name;
          }
        }
        if (!node.props) node.props = {};
      }
    }
    if (!migrated.assets) migrated.assets = [];
    if (!migrated.settings) migrated.settings = {};
    if (!migrated.settings.projectName) migrated.settings.projectName = 'My Game';
    if (!migrated.settings.resolutionWidth) migrated.settings.resolutionWidth = 800;
    if (!migrated.settings.resolutionHeight) migrated.settings.resolutionHeight = 600;
    migrated.version = 3;
    return migrated;
  },

  3: (data) => {
    const migrated = { ...data };
    migrated.sceneEntities = [];
    migrated.version = 4;
    return migrated;
  },

  4: (data) => {
    const migrated = { ...data };
    if (migrated.sceneEntities) {
      for (const ent of migrated.sceneEntities) {
        if (ent.graphAttached === undefined) {
          ent.graphAttached = !!(ent.graph && ent.graph.nodes && ent.graph.nodes.length > 0);
        }
      }
    }
    migrated.version = 5;
    return migrated;
  },
};

function migrateSaveData(data) {
  if (!data || typeof data !== 'object') return null;

  if (data.version === undefined || data.version === null) {
    data.version = 1;
  }

  if (data.version === SAVE_VERSION) return data;
  if (data.version > SAVE_VERSION) {
    console.warn('Save data is from a newer version. Some features may not work.');
    return data;
  }

  let migrated = { ...data };
  while (migrated.version < SAVE_VERSION) {
    const v = migrated.version;
    if (MIGRATIONS[v]) {
      migrated = MIGRATIONS[v](migrated);
      console.log(`Migrated save data from version ${v} to ${migrated.version}`);
    } else {
      console.warn(`No migration path from version ${v}. Jumping to latest.`);
      migrated.version = SAVE_VERSION;
      break;
    }
  }

  return migrated;
}

function createSaveData(graph, settings, assets, sceneEntities) {
  return {
    version: SAVE_VERSION,
    nodes: graph.nodes.map(n => ({
      id: n.id,
      type: n.type,
      x: n.x,
      y: n.y,
      props: { ...n.props },
    })),
    connections: graph.connections.map(c => ({
      fromNode: c.fromNode,
      fromPort: c.fromPort,
      toNode: c.toNode,
      toPort: c.toPort,
    })),
    nextNodeId: graph.nextNodeId,
    sceneEntities: (sceneEntities || []).map(e => ({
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
    })),
    settings: settings || {},
    assets: assets || [],
  };
}
