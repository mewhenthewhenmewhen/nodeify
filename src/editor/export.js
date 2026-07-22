class ExportManager {
  constructor() {
    this.settings = {
      consumerProduct: true,
      includeDevCopy: false,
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
        <div class="modal-body" id="export-step-1">
          <div class="settings-section">
            <div class="settings-section-title">Consumer Product?</div>
            <div class="settings-row">
              <label style="flex:1">Build standalone game folder (exe + game.nodeify + assets)</label>
              <input type="checkbox" id="ex-consumer" checked>
            </div>
            <div id="consumer-options" style="margin-top:8px">
              <div class="settings-row">
                <label style="flex:1">Include dev copy? (raw JSON for re-import)</label>
                <input type="checkbox" id="ex-devcopy">
              </div>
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

    const toggleDevCopy = () => {
      const isConsumer = document.getElementById('ex-consumer').checked;
      document.getElementById('consumer-options').style.display = isConsumer ? 'block' : 'none';
    };
    document.getElementById('ex-consumer').addEventListener('change', toggleDevCopy);
    toggleDevCopy();

    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.modal-btn-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    overlay.querySelector('.modal-btn-primary').addEventListener('click', () => {
      this.settings.consumerProduct = document.getElementById('ex-consumer').checked;
      this.settings.includeDevCopy = document.getElementById('ex-devcopy').checked;
      overlay.remove();
      if (onApply) onApply(this.settings);
    });
  }

  getData() { return { ...this.settings }; }
  setData(data) { Object.assign(this.settings, data); }
}
