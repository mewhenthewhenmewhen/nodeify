class SceneManager {
  constructor() {
    this.currentScene = 'main';
    this.channels = {};
    this._lastReceived = {};
    this.onSceneChange = null;
  }

  transmit(channel, data) {
    if (!this.channels[channel]) this.channels[channel] = [];
    this.channels[channel].push(data);
    this._lastReceived[channel] = data;
  }

  receive(channel) {
    if (!this.channels[channel] || !this.channels[channel].length) return undefined;
    const val = this.channels[channel].shift();
    this._lastReceived[channel] = val;
    return val;
  }

  clearChannels() {
    this.channels = {};
    this._lastReceived = {};
  }

  switchScene(name) {
    const old = this.currentScene;
    this.currentScene = name;
    this.clearChannels();
    if (this.onSceneChange) this.onSceneChange(name, old);
    return old;
  }

  reset() {
    this.currentScene = 'main';
    this.clearChannels();
  }
}

class GameEngine {
  constructor(viewportEl) {
    this.viewport = viewportEl;
    this.entities = new EntitySystem();
    this.audio = new AudioManager();
    this.inputManager = new InputManager(this);
    this.scenes = new SceneManager();
    this.variables = {};
    this.time = 0;
    this.deltaTime = 0;
    this.running = false;
    this.inputState = { keys: {}, mouse: { x: 0, y: 0, clicked: false, down: false } };
    this.pendingEvents = [];
    this._animFrame = null;
    this._lastTime = 0;
    this._previewAnimFrame = null;

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'viewport-canvas';
    this.canvas.style.cssText = 'width:100%;height:100%;display:block';
    this.viewport.appendChild(this.canvas);

    this.renderer = new Renderer3D(this.canvas);
    this._resizeCanvas();
    this._resizeObserver = new ResizeObserver(() => this._resizeCanvas());
    this._resizeObserver.observe(this.viewport);

    this._setupInput();
    this._startPreviewLoop();
  }

  _resizeCanvas() {
    const rect = this.viewport.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    if (this.renderer.gl) {
      this.renderer.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  _setupInput() {
    this.canvas.tabIndex = 1;
    this.canvas.style.outline = 'none';

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.inputState.mouse.x = e.clientX - rect.left;
      this.inputState.mouse.y = e.clientY - rect.top;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.inputState.mouse.down = true;
        this.inputState.mouse.clicked = true;
        this.pendingEvents.push({ type: 'mouse_click', x: this.inputState.mouse.x, y: this.inputState.mouse.y });
      }
    });

    this.canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.inputState.mouse.down = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      this.inputState.keys[e.key.toLowerCase()] = true;
      this.inputState.keys[e.code] = true;
      this.pendingEvents.push({ type: 'key_press', key: e.key.toLowerCase(), code: e.code });
    });

    document.addEventListener('keyup', (e) => {
      this.inputState.keys[e.key.toLowerCase()] = false;
      this.inputState.keys[e.code] = false;
    });
  }

  _startPreviewLoop() {
    const tick = () => {
      if (!this.running) {
        this.renderer.beginFrame();
        for (const entity of this.entities.entities) {
          this.renderer.drawEntity(entity);
        }
        this.renderer.endFrame();
      }
      this._previewAnimFrame = requestAnimationFrame(tick);
    };
    this._previewAnimFrame = requestAnimationFrame(tick);
  }

  reset() {
    this.entities.reset();
    this.variables = {};
    this.scenes.reset();
    this.time = 0;
    this.deltaTime = 0;
    this.pendingEvents = [];
    this.audio.stopAll();
  }

  focus() { this.canvas.focus(); }

  isKeyDown(key) { return !!this.inputState.keys[key.toLowerCase()]; }
  getMouse() { return { ...this.inputState.mouse }; }
  isMouseDown() { return this.inputState.mouse.down; }

  consumeClick() {
    if (this.inputState.mouse.clicked) {
      this.inputState.mouse.clicked = false;
      return true;
    }
    return false;
  }

  playSound(freq, duration, type, volume) {
    this.audio.playTone(freq, duration, type, volume);
  }

  start() {
    this.running = true;
    this._lastTime = performance.now();
    this.entities.reset();
    this.variables = {};
    this.scenes.clearChannels();
    this.time = 0;
    this._tick();
  }

  stop() {
    this.running = false;
    if (this._animFrame) {
      cancelAnimationFrame(this._animFrame);
      this._animFrame = null;
    }
    this.audio.stopAll();
  }

  _tick() {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min((now - this._lastTime) / 1000, 0.1);
    this._lastTime = now;
    this.deltaTime = dt;
    this.time += dt;

    this.entities.update(dt);
    this.inputManager.update();
    this._processEvents();

    this.renderer.beginFrame();
    for (const entity of this.entities.entities) {
      this.renderer.drawEntity(entity);
    }
    this.renderer.endFrame();

    this._animFrame = requestAnimationFrame(() => this._tick());
  }

  _processEvents() {
    const evts = this.pendingEvents.splice(0);
    for (const ev of evts) {
      this.scenes._lastReceived[ev.type] = ev;
    }
  }

  orbitCamera(dx, dy) { this.renderer.handleOrbit(dx, dy); }
  panCamera(dx, dy) { this.renderer.handlePan(dx, dy); }
  zoomCamera(delta) { this.renderer.handleZoom(delta); }

  destroy() {
    if (this._previewAnimFrame) cancelAnimationFrame(this._previewAnimFrame);
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
    if (this._resizeObserver) this._resizeObserver.disconnect();
  }
}
