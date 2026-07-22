class ExportManager {
  constructor() {
    this.settings = {
      splashScreen: false,
      splashImage: '',
      fullscreen: false,
      windowTitle: 'My Game',
      windowIcon: '',
    };
    this.onChange = null;
  }

  showSettings(onApply) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <span class="modal-title">Export Game</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="settings-section">
            <div class="settings-section-title">Game</div>
            <div class="settings-row"><label>Window Title</label><input type="text" id="ex-title" value="${this.settings.windowTitle}"></div>
            <div class="settings-row"><label>Fullscreen</label><input type="checkbox" id="ex-fullscreen" ${this.settings.fullscreen ? 'checked' : ''}></div>
          </div>
          <div class="settings-section">
            <div class="settings-section-title">Output</div>
            <div class="settings-row" style="flex-direction:column;gap:4px">
              <span style="color:var(--text-dim);font-size:11px">Exports a folder with:</span>
              <span style="color:var(--text-dim);font-size:11px">&bull; Nodeify.exe (game engine)</span>
              <span style="color:var(--text-dim);font-size:11px">&bull; .nodeify project file</span>
              <span style="color:var(--text-dim);font-size:11px">&bull; Assets folder (if any)</span>
              <span style="color:var(--text-dim);font-size:11px">&bull; README.txt</span>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn modal-btn-cancel">Cancel</button>
          <button class="modal-btn modal-btn-primary">Export</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.modal-btn-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    overlay.querySelector('.modal-btn-primary').addEventListener('click', () => {
      this.settings.windowTitle = document.getElementById('ex-title').value;
      this.settings.fullscreen = document.getElementById('ex-fullscreen').checked;
      overlay.remove();
      if (onApply) onApply(this.settings);
    });
  }

  getData() { return { ...this.settings }; }
  setData(data) { Object.assign(this.settings, data); }
}
