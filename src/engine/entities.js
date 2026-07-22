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
      name: config.name || `entity_${this.nextId}`,
      dimension: config.dimension || '2d',
      shape: config.shape || config.type || 'rectangle',
      x: config.x || 0,
      y: config.y || 0,
      z: config.z || 0,
      width: config.width || 32,
      height: config.height || 32,
      depth: config.depth || 32,
      color: config.color || '#e94560',
      text: config.text || '',
      fontSize: config.fontSize || 16,
      fontFamily: config.fontFamily || "'Segoe UI', sans-serif",
      textAlign: config.textAlign || 'center',
      visible: config.visible !== false,
      opacity: config.opacity !== undefined ? config.opacity : 1,
      rotation: config.rotation || 0,
      scaleX: config.scaleX || 1,
      scaleY: config.scaleY || 1,
      scaleZ: config.scaleZ || 1,
      velocityX: 0,
      velocityY: 0,
      velocityZ: 0,
      accelerationX: config.accelerationX || 0,
      accelerationY: config.accelerationY || 0,
      tags: config.tags || [],
      layer: config.layer || 'world',
      lifetime: config.lifetime || -1,
      age: 0,
      border: config.border || false,
      borderColor: config.borderColor || '#fff',
      borderWidth: config.borderWidth || 1,
      image: config.image || null,
      _imageObj: null,
      custom: config.custom || {},
    };

    if (entity.image) {
      const img = new Image();
      img.src = entity.image;
      img.onload = () => { entity._imageObj = img; };
    }

    this.entities.push(entity);
    return entity;
  }

  destroy(id) {
    this.entities = this.entities.filter(e => e.id !== id);
  }

  destroyByName(name) {
    this.entities = this.entities.filter(e => e.name !== name);
  }

  getById(id) {
    return this.entities.find(e => e.id === id);
  }

  getByName(name) {
    return this.entities.find(e => e.name === name);
  }

  getByTag(tag) {
    return this.entities.filter(e => e.tags.includes(tag));
  }

  getByDimension(dim) {
    return this.entities.filter(e => e.dimension === dim);
  }

  addTag(id, tag) {
    const entity = this.getById(id);
    if (entity && !entity.tags.includes(tag)) {
      entity.tags.push(tag);
    }
  }

  removeTag(id, tag) {
    const entity = this.getById(id);
    if (entity) {
      entity.tags = entity.tags.filter(t => t !== tag);
    }
  }

  setProperty(id, prop, value) {
    const entity = this.getById(id);
    if (entity) {
      entity[prop] = value;
    }
  }

  getProperty(id, prop) {
    const entity = this.getById(id);
    return entity ? entity[prop] : undefined;
  }

  update(dt) {
    for (const entity of this.entities) {
      entity.velocityX += entity.accelerationX * dt;
      entity.velocityY += entity.accelerationY * dt;
      entity.x += entity.velocityX * dt;
      entity.y += entity.velocityY * dt;
      entity.z += entity.velocityZ * dt;
      entity.age += dt;
    }

    this.entities = this.entities.filter(e => {
      if (e.lifetime > 0 && e.age >= e.lifetime) return false;
      return true;
    });
  }

  checkCollision(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  checkCollision3D(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y &&
      a.z < b.z + b.depth &&
      a.z + a.depth > b.z
    );
  }

  checkPointInEntity(px, py, entity) {
    return (
      px >= entity.x && px <= entity.x + entity.width &&
      py >= entity.y && py <= entity.y + entity.height
    );
  }

  findAllCollisions() {
    const results = [];
    for (let i = 0; i < this.entities.length; i++) {
      for (let j = i + 1; j < this.entities.length; j++) {
        const a = this.entities[i];
        const b = this.entities[j];
        if (a.dimension === '3d' && b.dimension === '3d') {
          if (this.checkCollision3D(a, b)) results.push([a, b]);
        } else if (a.dimension === '2d' && b.dimension === '2d') {
          if (this.checkCollision(a, b)) results.push([a, b]);
        }
      }
    }
    return results;
  }
}
