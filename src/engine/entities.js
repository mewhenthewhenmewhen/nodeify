class EntitySystem {
  constructor() {
    this.entities = [];
    this.nextId = 0;
  }

  reset() {
    this.entities = [];
    this.nextId = 0;
  }

  create(config = {}) {
    const entity = {
      id: this.nextId++,
      name: config.name || 'Entity ' + this.nextId,
      shape: config.shape || 'cube',
      x: config.x || 0,
      y: config.y || 0,
      z: config.z || 0,
      width: config.width || 1,
      height: config.height || 1,
      depth: config.depth || 1,
      rotationX: config.rotationX || 0,
      rotationY: config.rotationY || 0,
      rotationZ: config.rotationZ || 0,
      scaleX: config.scaleX !== undefined ? config.scaleX : 1,
      scaleY: config.scaleY !== undefined ? config.scaleY : 1,
      scaleZ: config.scaleZ !== undefined ? config.scaleZ : 1,
      color: config.color || '#5588cc',
      visible: config.visible !== false,
      opacity: config.opacity !== undefined ? config.opacity : 1,
      velocityX: 0,
      velocityY: 0,
      velocityZ: 0,
      tags: config.tags || [],
      layer: config.layer || 'default',
      lifetime: config.lifetime || -1,
      age: 0,
      graphAttached: false,
      graph: null,
      custom: config.custom || {},
    };
    this.entities.push(entity);
    return entity;
  }

  destroy(id) { this.entities = this.entities.filter(e => e.id !== id); }
  destroyByName(name) { this.entities = this.entities.filter(e => e.name !== name); }
  getById(id) { return this.entities.find(e => e.id === id); }
  getByName(name) { return this.entities.find(e => e.name === name); }
  getByTag(tag) { return this.entities.filter(e => e.tags.includes(tag)); }

  addTag(id, tag) {
    const e = this.getById(id);
    if (e && !e.tags.includes(tag)) e.tags.push(tag);
  }

  setProperty(id, prop, value) {
    const e = this.getById(id);
    if (e) e[prop] = value;
  }

  getProperty(id, prop) {
    const e = this.getById(id);
    return e ? e[prop] : undefined;
  }

  update(dt) {
    for (const e of this.entities) {
      e.x += e.velocityX * dt;
      e.y += e.velocityY * dt;
      e.z += e.velocityZ * dt;
      e.age += dt;
    }
    this.entities = this.entities.filter(e => e.lifetime <= 0 || e.age < e.lifetime);
  }

  checkCollision(a, b) {
    return Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
           Math.abs(a.y - b.y) < (a.height + b.height) / 2 &&
           Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
  }

  checkPointInEntity(px, py, pz, entity) {
    return Math.abs(px - entity.x) < entity.width / 2 &&
           Math.abs(py - entity.y) < entity.height / 2 &&
           Math.abs(pz - entity.z) < entity.depth / 2;
  }
}
