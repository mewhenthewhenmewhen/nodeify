class PhysicsDebugger {
  constructor(engine) {
    this.engine = engine;
    this.enabled = false;
    this.bodies = [];
    this.gravity = { x: 0, y: 980 };
    this.debugDraw = true;
    this.collisionPairs = [];
  }

  addBody(entity, options = {}) {
    const body = {
      entity,
      velocityX: options.velocityX || 0,
      velocityY: options.velocityY || 0,
      mass: options.mass || 1,
      friction: options.friction || 0.3,
      restitution: options.restitution || 0.5,
      isStatic: options.isStatic || false,
      collider: {
        type: options.colliderType || 'box',
        width: options.colliderWidth || entity.width,
        height: options.colliderHeight || entity.height,
      },
      grounded: false,
    };
    this.bodies.push(body);
    return body;
  }

  removeBody(entityId) {
    this.bodies = this.bodies.filter(b => b.entity.id !== entityId);
  }

  getBody(entityId) {
    return this.bodies.find(b => b.entity.id === entityId);
  }

  applyForce(entityId, fx, fy) {
    const body = this.getBody(entityId);
    if (body && !body.isStatic) {
      body.velocityX += fx / body.mass;
      body.velocityY += fy / body.mass;
    }
  }

  setVelocity(entityId, vx, vy) {
    const body = this.getBody(entityId);
    if (body) {
      body.velocityX = vx;
      body.velocityY = vy;
    }
  }

  raycast(startX, startY, endX, endY) {
    const dx = endX - startX;
    const dy = endY - startY;
    const len = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.ceil(len / 2);
    const stepX = dx / steps;
    const stepY = dy / steps;

    for (let i = 0; i <= steps; i++) {
      const px = startX + stepX * i;
      const py = startY + stepY * i;
      for (const body of this.bodies) {
        if (body.entity.visible &&
            px >= body.entity.x && px <= body.entity.x + body.entity.width &&
            py >= body.entity.y && py <= body.entity.y + body.entity.height) {
          return { entity: body.entity, x: px, y: py };
        }
      }
    }
    return null;
  }

  update(dt) {
    if (!this.enabled) return;
    this.collisionPairs = [];

    for (const body of this.bodies) {
      if (body.isStatic) continue;

      body.velocityX += this.gravity.x * dt;
      body.velocityY += this.gravity.y * dt;

      body.entity.x += body.velocityX * dt;
      body.entity.y += body.velocityY * dt;
    }

    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        if (this._checkCollision(a, b)) {
          this.collisionPairs.push([a, b]);
          this._resolveCollision(a, b);
        }
      }
    }

    for (const body of this.bodies) {
      const e = body.entity;
      if (e.y + e.height > this.engine.renderer.scene.height) {
        e.y = this.engine.renderer.scene.height - e.height;
        body.velocityY = -body.velocityY * body.restitution;
        if (Math.abs(body.velocityY) < 10) { body.velocityY = 0; body.grounded = true; }
      }
      if (e.x < 0) { e.x = 0; body.velocityX = -body.velocityX * body.restitution; }
      if (e.x + e.width > this.engine.renderer.scene.width) {
        e.x = this.engine.renderer.scene.width - e.width;
        body.velocityX = -body.velocityX * body.restitution;
      }
    }
  }

  _checkCollision(a, b) {
    const ae = a.entity, be = b.entity;
    return (
      ae.x < be.x + be.width &&
      ae.x + ae.width > be.x &&
      ae.y < be.y + be.height &&
      ae.y + ae.height > be.y
    );
  }

  _resolveCollision(a, b) {
    const ae = a.entity, be = b.entity;
    const overlapX = Math.min(ae.x + ae.width - be.x, be.x + be.width - ae.x);
    const overlapY = Math.min(ae.y + ae.height - be.y, be.y + be.height - ae.y);

    if (overlapX < overlapY) {
      const sign = ae.x < be.x ? -1 : 1;
      if (!a.isStatic) ae.x += sign * overlapX / 2;
      if (!b.isStatic) be.x -= sign * overlapX / 2;
      const va = a.isStatic ? 0 : a.velocityX;
      const vb = b.isStatic ? 0 : b.velocityX;
      a.velocityX = vb * a.restitution;
      b.velocityX = va * b.restitution;
    } else {
      const sign = ae.y < be.y ? -1 : 1;
      if (!a.isStatic) ae.y += sign * overlapY / 2;
      if (!b.isStatic) be.y -= sign * overlapY / 2;
      const va = a.isStatic ? 0 : a.velocityY;
      const vb = b.isStatic ? 0 : b.velocityY;
      a.velocityY = vb * a.restitution;
      b.velocityY = va * b.restitution;
      if (sign > 0) { a.grounded = true; } else { b.grounded = true; }
    }
  }

  drawDebug(renderer) {
    if (!this.enabled || !this.debugDraw) return;
    const ctx = renderer.ctx;

    for (const body of this.bodies) {
      const e = body.entity;
      ctx.save();
      ctx.strokeStyle = body.isStatic ? '#ff0' : '#0f0';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 2]);
      ctx.strokeRect(e.x, e.y, e.width, e.height);
      ctx.setLineDash([]);

      if (!body.isStatic && body.velocityX !== 0 || body.velocityY !== 0) {
        ctx.strokeStyle = '#f80';
        ctx.beginPath();
        ctx.moveTo(e.x + e.width / 2, e.y + e.height / 2);
        ctx.lineTo(
          e.x + e.width / 2 + body.velocityX * 0.05,
          e.y + e.height / 2 + body.velocityY * 0.05
        );
        ctx.stroke();
      }

      ctx.restore();
    }

    for (const [a, b] of this.collisionPairs) {
      const ax = a.entity.x + a.entity.width / 2;
      const ay = a.entity.y + a.entity.height / 2;
      const bx = b.entity.x + b.entity.width / 2;
      const by = b.entity.y + b.entity.height / 2;
      ctx.strokeStyle = '#f00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  reset() {
    this.bodies = [];
    this.collisionPairs = [];
  }

  getState() {
    return {
      enabled: this.enabled,
      bodyCount: this.bodies.length,
      activeBodies: this.bodies.filter(b => !b.isStatic).length,
      staticBodies: this.bodies.filter(b => b.isStatic).length,
      collisionPairs: this.collisionPairs.length,
      gravity: { ...this.gravity },
    };
  }
}
