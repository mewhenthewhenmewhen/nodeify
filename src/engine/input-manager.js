class InputManager {
  constructor(engine) {
    this.engine = engine;
    this.mappings = {};
    this.gamepads = [];
    this._gamepadPolling = null;
  }

  addMapping(name, keys) {
    this.mappings[name] = {
      keys: Array.isArray(keys) ? keys : [keys],
      pressed: false,
      justPressed: false,
      justReleased: false,
    };
  }

  removeMapping(name) {
    delete this.mappings[name];
  }

  getMapping(name) {
    return this.mappings[name] || null;
  }

  isMappingActive(name) {
    const m = this.mappings[name];
    return m ? m.pressed : false;
  }

  update() {
    for (const [name, mapping] of Object.entries(this.mappings)) {
      let wasPressed = mapping.pressed;
      mapping.pressed = false;
      for (const key of mapping.keys) {
        if (this.engine.isKeyDown(key)) {
          mapping.pressed = true;
          break;
        }
      }
      mapping.justPressed = mapping.pressed && !wasPressed;
      mapping.justReleased = !mapping.pressed && wasPressed;
    }
  }

  startGamepadPolling() {
    this._gamepadPolling = setInterval(() => this._pollGamepads(), 16);
  }

  stopGamepadPolling() {
    if (this._gamepadPolling) {
      clearInterval(this._gamepadPolling);
      this._gamepadPolling = null;
    }
  }

  _pollGamepads() {
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.gamepads = [];
    for (let i = 0; i < gamepads.length; i++) {
      if (gamepads[i]) {
        this.gamepads.push({
          id: gamepads[i].id,
          axes: [...gamepads[i].axes],
          buttons: gamepads[i].buttons.map(b => ({ pressed: b.pressed, value: b.value })),
        });
      }
    }
  }

  getGamepadAxis(gamepadIndex, axisIndex) {
    const gp = this.gamepads[gamepadIndex];
    if (!gp) return 0;
    const deadzone = 0.15;
    const val = gp.axes[axisIndex] || 0;
    return Math.abs(val) < deadzone ? 0 : val;
  }

  isGamepadButtonPressed(gamepadIndex, buttonIndex) {
    const gp = this.gamepads[gamepadIndex];
    if (!gp) return false;
    return gp.buttons[buttonIndex]?.pressed || false;
  }

  destroy() {
    this.stopGamepadPolling();
  }
}
