class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.ready = false;
    this.camera = {
      x: 0, y: 5, z: 12,
      targetX: 0, targetY: 0, targetZ: 0,
      fov: 50, near: 0.1, far: 500,
      yaw: -45, pitch: 25, distance: 14,
    };
    this.lightDir = [0.5, 0.8, 0.6];
    this.ambient = 0.3;
    this.background = [0.08, 0.09, 0.12, 1.0];
    this._init();
  }

  _init() {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (!gl) { console.warn('WebGL2 unavailable'); return; }
    this.gl = gl;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(...this.background);
    this._initShaders();
    this._initMeshes();
    this.ready = true;
  }

  _initShaders() {
    const gl = this.gl;
    const vsSource = `#version 300 es
      layout(location=0) in vec3 aPos;
      layout(location=1) in vec3 aNormal;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      out vec3 vNormal;
      out vec3 vWorldPos;
      void main() {
        gl_Position = uMVP * vec4(aPos, 1.0);
        vNormal = mat3(uModel) * aNormal;
        vWorldPos = (uModel * vec4(aPos, 1.0)).xyz;
      }`;
    const fsSource = `#version 300 es
      precision mediump float;
      in vec3 vNormal;
      in vec3 vWorldPos;
      uniform vec3 uColor;
      uniform vec3 uLightDir;
      uniform float uAmbient;
      out vec4 fragColor;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 l = normalize(uLightDir);
        float diff = max(dot(n, l), 0.0);
        vec3 c = uColor * (uAmbient + diff * (1.0 - uAmbient));
        fragColor = vec4(c, 1.0);
      }`;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
    this.program = prog;
    this.uMVP = gl.getUniformLocation(prog, 'uMVP');
    this.uModel = gl.getUniformLocation(prog, 'uModel');
    this.uColor = gl.getUniformLocation(prog, 'uColor');
    this.uLightDir = gl.getUniformLocation(prog, 'uLightDir');
    this.uAmbient = gl.getUniformLocation(prog, 'uAmbient');
  }

  _initMeshes() {
    this.meshes = {};
    this.meshes.cube = this._createMesh(...this._cubeData());
    this.meshes.plane = this._createMesh(...this._planeData());
    this.meshes.sphere = this._createMesh(...this._sphereData(16, 12));
  }

  _createMesh(vertices, normals, indices) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  _cubeData() {
    const n = [
      0,0,1, 0,0,1, 0,0,1, 0,0,1,
      0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
      0,1,0, 0,1,0, 0,1,0, 0,1,0,
      0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
      1,0,0, 1,0,0, 1,0,0, 1,0,0,
      -1,0,0, -1,0,0, -1,0,0, -1,0,0,
    ];
    const v = [
      -1,-1,1, 1,-1,1, 1,1,1, -1,1,1,
      -1,-1,-1, -1,1,-1, 1,1,-1, 1,-1,-1,
      -1,1,-1, -1,1,1, 1,1,1, 1,1,-1,
      -1,-1,-1, 1,-1,-1, 1,-1,1, -1,-1,1,
      1,-1,-1, 1,1,-1, 1,1,1, 1,-1,1,
      -1,-1,-1, -1,-1,1, -1,1,1, -1,1,-1,
    ].map((x,i) => x * 0.5);
    const idx = [];
    for (let i = 0; i < 6; i++) { const o = i * 4; idx.push(o,o+1,o+2,o,o+2,o+3); }
    return [v, n, idx];
  }

  _planeData() {
    const v = [-0.5,0,-0.5, 0.5,0,-0.5, 0.5,0,0.5, -0.5,0,0.5];
    const n = [0,1,0, 0,1,0, 0,1,0, 0,1,0];
    const idx = [0,1,2, 0,2,3];
    return [v, n, idx];
  }

  _sphereData(segs, rings) {
    const v = [], n = [], idx = [];
    for (let r = 0; r <= rings; r++) {
      const phi = Math.PI * r / rings;
      for (let s = 0; s <= segs; s++) {
        const theta = 2 * Math.PI * s / segs;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        v.push(nx * 0.5, ny * 0.5, nz * 0.5);
        n.push(nx, ny, nz);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segs; s++) {
        const a = r * (segs + 1) + s;
        const b = a + segs + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return [v, n, idx];
  }

  _updateCamera() {
    const rad = this.camera.yaw * Math.PI / 180;
    const prad = this.camera.pitch * Math.PI / 180;
    const d = this.camera.distance;
    this.camera.x = this.camera.targetX + d * Math.cos(prad) * Math.sin(rad);
    this.camera.y = this.camera.targetY + d * Math.sin(prad);
    this.camera.z = this.camera.targetZ + d * Math.cos(prad) * Math.cos(rad);
  }

  _perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov * Math.PI / 360);
    const nf = 1 / (near - far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  }

  _lookAt(eye, target, up) {
    const zx = eye[0]-target[0], zy = eye[1]-target[1], zz = eye[2]-target[2];
    let l = Math.sqrt(zx*zx+zy*zy+zz*zz);
    const fz = [zx/l, zy/l, zz/l];
    const rx = up[1]*fz[2]-up[2]*fz[1], ry = up[2]*fz[0]-up[0]*fz[2], rz = up[0]*fz[1]-up[1]*fz[0];
    l = Math.sqrt(rx*rx+ry*ry+rz*rz);
    const fr = l ? [rx/l,ry/l,rz/l] : [1,0,0];
    const fu = [fz[1]*fr[2]-fz[2]*fr[1], fz[2]*fr[0]-fz[0]*fr[2], fz[0]*fr[1]-fz[1]*fr[0]];
    return [fr[0],fu[0],fz[0],0, fr[1],fu[1],fz[1],0, fr[2],fu[2],fz[2],0,
      -(fr[0]*eye[0]+fr[1]*eye[1]+fr[2]*eye[2]),
      -(fu[0]*eye[0]+fu[1]*eye[1]+fu[2]*eye[2]),
      -(fz[0]*eye[0]+fz[1]*eye[1]+fz[2]*eye[2]), 1];
  }

  _mul4(a, b) {
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      r[i*4+j] = a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];
    }
    return r;
  }

  _translationMatrix(x, y, z) {
    return [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
  }

  _rotationMatrix(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    const rxm = [1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1];
    const rym = [cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1];
    const rzm = [cz,sz,0,0, -sz,cz,0,0, 0,0,1,0, 0,0,0,1];
    return this._mul4(rzm, this._mul4(rym, rxm));
  }

  _scaleMatrix(sx, sy, sz) {
    return [sx,0,0,0, 0,sy,0,0, 0,0,sz,0, 0,0,0,1];
  }

  _drawMesh(mesh, mvp, model, color) {
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uMVP, false, mvp);
    gl.uniformMatrix4fv(this.uModel, false, model);
    gl.uniform3fv(this.uColor, color);
    gl.uniform3fv(this.uLightDir, this.lightDir);
    gl.uniform1f(this.uAmbient, this.ambient);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  _parseColor(hex) {
    if (!hex || typeof hex !== 'string') return [0.5, 0.5, 0.5];
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    if (hex.length < 6) return [0.5, 0.5, 0.5];
    return [parseInt(hex.slice(0,2),16)/255, parseInt(hex.slice(2,4),16)/255, parseInt(hex.slice(4,6),16)/255];
  }

  _drawGrid() {
    const gl = this.gl;
    const gridSize = 20;
    const step = 1;
    const color = [0.2, 0.22, 0.25];
    const program = this.program;
    gl.useProgram(program);

    const vLines = [];
    const nLines = [];
    const iLines = [];
    for (let i = -gridSize; i <= gridSize; i += step) {
      const idx = vLines.length / 3;
      vLines.push(i, 0, -gridSize, i, 0, gridSize);
      nLines.push(0,1,0, 0,1,0);
      iLines.push(idx, idx + 1);
    }
    for (let i = -gridSize; i <= gridSize; i += step) {
      const idx = vLines.length / 3;
      vLines.push(-gridSize, 0, i, gridSize, 0, i);
      nLines.push(0,1,0, 0,1,0);
      iLines.push(idx, idx + 1);
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vLines), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nLines), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(iLines), gl.STATIC_DRAW);

    const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    const vp = this._mul4(this._perspective(this.camera.fov, this.canvas.width / this.canvas.height, this.camera.near, this.camera.far),
      this._lookAt([this.camera.x, this.camera.y, this.camera.z], [this.camera.targetX, this.camera.targetY, this.camera.targetZ], [0,1,0]));
    gl.uniformMatrix4fv(this.uMVP, false, vp);
    gl.uniformMatrix4fv(this.uModel, false, identity);
    gl.uniform3fv(this.uColor, color);
    gl.uniform3fv(this.uLightDir, this.lightDir);
    gl.uniform1f(this.uAmbient, 0.6);

    gl.bindVertexArray(vao);
    gl.drawElements(gl.LINES, iLines.length, gl.UNSIGNED_SHORT, 0);

    gl.deleteBuffer(vb);
    gl.deleteBuffer(nb);
    gl.deleteBuffer(ib);
    gl.deleteVertexArray(vao);
    gl.uniform1f(this.uAmbient, this.ambient);
  }

  beginFrame() {
    if (!this.ready) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this._updateCamera();
    gl.useProgram(this.program);
    this._vp = this._mul4(
      this._perspective(this.camera.fov, this.canvas.width / this.canvas.height, this.camera.near, this.camera.far),
      this._lookAt([this.camera.x, this.camera.y, this.camera.z], [this.camera.targetX, this.camera.targetY, this.camera.targetZ], [0,1,0])
    );
    this._drawGrid();
  }

  drawEntity(entity) {
    if (!this.ready || !entity.visible) return;
    const mesh = this.meshes[entity.shape] || this.meshes.cube;
    const color = this._parseColor(entity.color);
    const scaledW = (entity.width || 1) / 2;
    const scaledH = (entity.height || 1) / 2;
    const scaledD = (entity.depth || 1) / 2;
    const tx = this._translationMatrix(entity.x || 0, entity.y || 0, entity.z || 0);
    const rx = this._rotationMatrix((entity.rotationX || 0) * Math.PI / 180, (entity.rotationY || 0) * Math.PI / 180, (entity.rotationZ || 0) * Math.PI / 180);
    const sc = this._scaleMatrix(scaledW * 2, scaledH * 2, scaledD * 2);
    const model = this._mul4(tx, this._mul4(rx, sc));
    const mvp = this._mul4(this._vp, model);
    this._drawMesh(mesh, mvp, model, color);
  }

  endFrame() {
    if (!this.ready) return;
    this.gl.flush();
  }

  handleOrbit(dx, dy) {
    this.camera.yaw += dx * 0.5;
    this.camera.pitch = Math.max(-89, Math.min(89, this.camera.pitch + dy * 0.5));
  }

  handlePan(dx, dy) {
    const speed = this.camera.distance * 0.002;
    const rad = this.camera.yaw * Math.PI / 180;
    this.camera.targetX -= (Math.cos(rad) * dx + Math.sin(rad) * dy) * speed;
    this.camera.targetZ -= (-Math.sin(rad) * dx + Math.cos(rad) * dy) * speed;
    this.camera.targetY += dy * speed * 0.5;
  }

  handleZoom(delta) {
    this.camera.distance = Math.max(1, Math.min(100, this.camera.distance * (1 + delta * 0.001)));
  }
}
