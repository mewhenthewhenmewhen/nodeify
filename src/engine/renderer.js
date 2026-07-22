class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = '2d';
    this.camera = { x: 0, y: 0, zoom: 1, rotation: 0 };
    this.scene = { background: '#1a1d23', width: 800, height: 600, ambientLight: 1.0 };
    this.gridVisible = true;
    this.gridSize = 32;
    this.debugBounds = false;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.fillStyle = this.scene.background;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  beginFrame() {
    this.clear();
    this.ctx.save();
    this.ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
    this.ctx.scale(this.camera.zoom, this.camera.zoom);
    this.ctx.rotate((this.camera.rotation * Math.PI) / 180);
    this.ctx.translate(-this.camera.x, -this.camera.y);
  }

  endFrame() {
    this.ctx.restore();
  }

  drawGrid() {
    if (!this.gridVisible) return;
    const ctx = this.ctx;
    const gs = this.gridSize;
    const startX = Math.floor((this.camera.x - this.canvas.width / 2 / this.camera.zoom) / gs) * gs;
    const startY = Math.floor((this.camera.y - this.canvas.height / 2 / this.camera.zoom) / gs) * gs;
    const endX = startX + this.canvas.width / this.camera.zoom + gs * 2;
    const endY = startY + this.canvas.height / this.camera.zoom + gs * 2;

    ctx.strokeStyle = '#252830';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += gs) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gs) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  }

  drawOrigin() {
    const ctx = this.ctx;
    ctx.strokeStyle = '#4448';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 20);
    ctx.stroke();
  }

  drawEntity2D(entity) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(entity.x + entity.width / 2, entity.y + entity.height / 2);
    ctx.rotate((entity.rotation * Math.PI) / 180);
    ctx.scale(entity.scaleX, entity.scaleY);

    const alpha = entity.opacity !== undefined ? entity.opacity : 1;
    ctx.globalAlpha = alpha;

    switch (entity.shape) {
      case 'rectangle':
        ctx.fillStyle = entity.color;
        ctx.fillRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
        if (entity.border) {
          ctx.strokeStyle = entity.borderColor || '#fff';
          ctx.lineWidth = entity.borderWidth || 1;
          ctx.strokeRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
        }
        break;

      case 'circle':
        ctx.fillStyle = entity.color;
        ctx.beginPath();
        ctx.arc(0, 0, entity.width / 2, 0, Math.PI * 2);
        ctx.fill();
        if (entity.border) {
          ctx.strokeStyle = entity.borderColor || '#fff';
          ctx.lineWidth = entity.borderWidth || 1;
          ctx.stroke();
        }
        break;

      case 'triangle':
        ctx.fillStyle = entity.color;
        ctx.beginPath();
        ctx.moveTo(0, -entity.height / 2);
        ctx.lineTo(-entity.width / 2, entity.height / 2);
        ctx.lineTo(entity.width / 2, entity.height / 2);
        ctx.closePath();
        ctx.fill();
        break;

      case 'text':
        ctx.fillStyle = entity.color;
        ctx.font = `${entity.fontSize || 16}px ${entity.fontFamily || "'Segoe UI', sans-serif"}`;
        ctx.textAlign = entity.textAlign || 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(entity.text || entity.name, 0, 0);
        break;

      case 'sprite':
        if (entity.image && entity._imageObj) {
          ctx.drawImage(entity._imageObj, -entity.width / 2, -entity.height / 2, entity.width, entity.height);
        } else {
          ctx.fillStyle = entity.color;
          ctx.fillRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
        }
        break;

      default:
        ctx.fillStyle = entity.color;
        ctx.fillRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
    }

    ctx.globalAlpha = 1;

    if (this.debugBounds) {
      ctx.strokeStyle = '#0f0';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  drawEntity3D(entity) {
    // Placeholder for future 3D rendering
    // When implemented, this will use WebGL/Three.js/etc.
    // For now, render as a flat representation
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(entity.x + entity.width / 2, entity.y + entity.height / 2);
    ctx.fillStyle = entity.color;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fff3';
    ctx.lineWidth = 1;
    ctx.strokeRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height);
    ctx.restore();
  }

  drawEntity(entity) {
    if (!entity.visible) return;

    if (entity.dimension === '3d') {
      this.drawEntity3D(entity);
    } else {
      this.drawEntity2D(entity);
    }
  }

  drawPhysicsDebug(physics) {
    if (!physics.enabled || !physics.debugDraw) return;
    const ctx = this.ctx;

    for (const body of physics.bodies) {
      const e = body.entity;
      ctx.save();
      ctx.strokeStyle = body.isStatic ? '#fdd835' : '#4caf50';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(e.x, e.y, e.width, e.height);
      ctx.setLineDash([]);

      if (!body.isStatic && (body.velocityX !== 0 || body.velocityY !== 0)) {
        ctx.strokeStyle = '#ff9800';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x + e.width / 2, e.y + e.height / 2);
        ctx.lineTo(
          e.x + e.width / 2 + body.velocityX * 0.05,
          e.y + e.height / 2 + body.velocityY * 0.05
        );
        ctx.stroke();
      }

      if (body.grounded) {
        ctx.strokeStyle = '#4caf50';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + e.height);
        ctx.lineTo(e.x + e.width, e.y + e.height);
        ctx.stroke();
      }

      ctx.restore();
    }

    for (const [a, b] of physics.collisionPairs) {
      const ax = a.entity.x + a.entity.width / 2;
      const ay = a.entity.y + a.entity.height / 2;
      const bx = b.entity.x + b.entity.width / 2;
      const by = b.entity.y + b.entity.height / 2;
      ctx.strokeStyle = '#f44336';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  drawTileMap(tileMap) {
    if (!tileMap) return;
    const ctx = this.ctx;
    for (let y = 0; y < tileMap.height; y++) {
      for (let x = 0; x < tileMap.width; x++) {
        const tileId = tileMap.tiles[y]?.[x];
        if (tileId >= 0) {
          const colors = ['#4a4a4a', '#5a5a5a', '#6a8a5a', '#8a6a4a', '#4a6a8a', '#8a4a6a', '#6a6a6a', '#3a3a3a'];
          ctx.fillStyle = colors[tileId % colors.length];
          ctx.fillRect(
            x * tileMap.tileSize, y * tileMap.tileSize,
            tileMap.tileSize - 1, tileMap.tileSize - 1
          );
        }
      }
    }
  }

  drawHUD(entities) {
    const ctx = this.ctx;
    for (const entity of entities) {
      if (!entity.visible || entity.layer !== 'hud') continue;
      ctx.save();
      ctx.translate(entity.x, entity.y);
      ctx.fillStyle = entity.color;
      ctx.font = `${entity.fontSize || 16}px ${entity.fontFamily || "'Segoe UI', sans-serif"}`;
      ctx.textAlign = entity.textAlign || 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(entity.text || '', 0, 0);
      ctx.restore();
    }
  }

  screenToWorld(sx, sy) {
    const wx = (sx - this.canvas.width / 2) / this.camera.zoom + this.camera.x;
    const wy = (sy - this.canvas.height / 2) / this.camera.zoom + this.camera.y;
    return { x: wx, y: wy };
  }

  worldToScreen(wx, wy) {
    const sx = (wx - this.camera.x) * this.camera.zoom + this.canvas.width / 2;
    const sy = (wy - this.camera.y) * this.camera.zoom + this.canvas.height / 2;
    return { x: sx, y: sy };
  }
}
