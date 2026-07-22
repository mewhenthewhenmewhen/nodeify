class ProjectSettings {
  constructor() {
    this.settings = {
      projectName: 'My Game',
      resolutionWidth: 800,
      resolutionHeight: 600,
      backgroundColor: '#1a1d23',
      fullscreen: false,
      pixelArt: false,
      enablePhysics: false,
      enableAudio: true,
      defaultGravity: 980,
      maxFPS: 60,
      customProperties: {},
    };
    this.onChange = null;
  }

  show() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-header">
        <span class="modal-title">Project Settings</span>
        <button class="modal-close">&times;</button>
      </div>
      <div class="modal-body">
        <div class="settings-section">
          <div class="settings-section-title">General</div>
          <div class="settings-row"><label>Project Name</label><input type="text" id="ps-name" value="${this.settings.projectName}"></div>
          <div class="settings-row"><label>Resolution</label><div class="settings-inline">
            <input type="number" id="ps-width" value="${this.settings.resolutionWidth}" min="1" style="width:80px">
            <span>&times;</span>
            <input type="number" id="ps-height" value="${this.settings.resolutionHeight}" min="1" style="width:80px">
          </div></div>
          <div class="settings-row"><label>Background Color</label><input type="color" id="ps-bg" value="${this.settings.backgroundColor}"></div>
          <div class="settings-row"><label>Fullscreen</label><input type="checkbox" id="ps-fullscreen" ${this.settings.fullscreen ? 'checked' : ''}></div>
          <div class="settings-row"><label>Pixel Art Mode</label><input type="checkbox" id="ps-pixel" ${this.settings.pixelArt ? 'checked' : ''}></div>
        </div>
        <div class="settings-section">
          <div class="settings-section-title">Physics</div>
          <div class="settings-row"><label>Enable Physics</label><input type="checkbox" id="ps-physics" ${this.settings.enablePhysics ? 'checked' : ''}></div>
          <div class="settings-row"><label>Gravity</label><input type="number" id="ps-gravity" value="${this.settings.defaultGravity}" style="width:80px"></div>
        </div>
        <div class="settings-section">
          <div class="settings-section-title">Audio</div>
          <div class="settings-row"><label>Enable Audio</label><input type="checkbox" id="ps-audio" ${this.settings.enableAudio ? 'checked' : ''}></div>
        </div>
        <div class="settings-section">
          <div class="settings-section-title">Performance</div>
          <div class="settings-row"><label>Max FPS</label><input type="number" id="ps-fps" value="${this.settings.maxFPS}" min="1" max="240" style="width:80px"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="modal-btn modal-btn-cancel">Cancel</button>
        <button class="modal-btn modal-btn-primary">Apply</button>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    modal.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    modal.querySelector('.modal-btn-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    modal.querySelector('.modal-btn-primary').addEventListener('click', () => {
      this.settings.projectName = document.getElementById('ps-name').value;
      this.settings.resolutionWidth = parseInt(document.getElementById('ps-width').value) || 800;
      this.settings.resolutionHeight = parseInt(document.getElementById('ps-height').value) || 600;
      this.settings.backgroundColor = document.getElementById('ps-bg').value;
      this.settings.fullscreen = document.getElementById('ps-fullscreen').checked;
      this.settings.pixelArt = document.getElementById('ps-pixel').checked;
      this.settings.enablePhysics = document.getElementById('ps-physics').checked;
      this.settings.enableAudio = document.getElementById('ps-audio').checked;
      this.settings.defaultGravity = parseFloat(document.getElementById('ps-gravity').value) || 980;
      this.settings.maxFPS = parseInt(document.getElementById('ps-fps').value) || 60;
      if (this.onChange) this.onChange(this.settings);
      overlay.remove();
    });
  }

  getData() { return { ...this.settings }; }
  setData(data) { Object.assign(this.settings, data); }
}
