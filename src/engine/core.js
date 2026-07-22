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
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.entities = new EntitySystem();
    this.audio = new AudioManager();
    this.inputManager = new InputManager(this);
    this.physics = new PhysicsDebugger(this);
    this.scenes = new SceneManager();
    this.variables = {};
    this.time = 0;
    this.deltaTime = 0;
    this.running = false;
    this.inputState = { keys: {}, mouse: { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false, rightDown: false } };
    this.pendingEvents = [];
    this.audioContext = null;
    this._setupInput();
  }

  _setupInput() {
    this.canvas.tabIndex = 1;
    this.canvas.style.outline = 'none';

    this.canvas.addEventListener('keydown', (e) => {
      this.inputState.keys[e.key.toLowerCase()] = true;
      this.inputState.keys[e.code] = true;
      this.pendingEvents.push({ type: 'key_press', key: e.key.toLowerCase(), code: e.code });
      e.preventDefault();
    });

    this.canvas.addEventListener('keyup', (e) => {
      this.inputState.keys[e.key.toLowerCase()] = false;
      this.inputState.keys[e.code] = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const sx = (e.clientX - rect.left) * scaleX;
      const sy = (e.clientY - rect.top) * scaleY;
      this.inputState.mouse.x = sx;
      this.inputState.mouse.y = sy;
      const world = this.renderer.screenToWorld(sx, sy);
      this.inputState.mouse.worldX = world.x;
      this.inputState.mouse.worldY = world.y;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.inputState.mouse.down = true;
        this.inputState.mouse.clicked = true;
        this.pendingEvents.push({ type: 'mouse_click', x: this.inputState.mouse.x, y: this.inputState.mouse.y, worldX: this.inputState.mouse.worldX, worldY: this.inputState.mouse.worldY });
      }
      if (e.button === 2) {
        this.inputState.mouse.rightDown = true;
        this.pendingEvents.push({ type: 'right_click', x: this.inputState.mouse.x, y: this.inputState.mouse.y });
      }
    });

    this.canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.inputState.mouse.down = false;
      if (e.button === 2) this.inputState.mouse.rightDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  reset() {
    this.entities.reset();
    this.variables = {};
    this.scenes.reset();
    this.time = 0;
    this.deltaTime = 0;
    this.pendingEvents = [];
    this.audio.stopAll();
    this.physics.reset();
    this.inputManager.stopGamepadPolling();
  }

  focus() {
    this.canvas.focus();
  }

  isKeyDown(key) {
    return !!this.inputState.keys[key.toLowerCase()];
  }

  getMouse() {
    return { ...this.inputState.mouse };
  }

  isMouseDown() {
    return this.inputState.mouse.down;
  }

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
}
