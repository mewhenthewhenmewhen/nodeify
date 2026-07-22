class ProjectLauncher {
  constructor(onAction) {
    this.onAction = onAction;
    this.overlay = null;
  }

  show() {
    const recent = this._getRecent();
    const showOnStartup = localStorage.getItem('nodeify_show_launcher') !== 'false';

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-overlay';
    this.overlay.innerHTML = `
      <div class="modal launcher-modal">
        <div class="modal-header">
          <span class="modal-title">Nodeify</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body launcher-body">
          <div class="launcher-grid">
            <button class="launcher-card launcher-new" data-action="new">
              <div class="launcher-card-icon">&#43;</div>
              <div class="launcher-card-label">New Empty Project</div>
            </button>
            <button class="launcher-card launcher-open" data-action="open">
              <div class="launcher-card-icon">&#128194;</div>
              <div class="launcher-card-label">Open from File</div>
            </button>
            <button class="launcher-card launcher-import" data-action="import">
              <div class="launcher-card-icon">&#128229;</div>
              <div class="launcher-card-label">Import JSON</div>
            </button>
          </div>
          <div class="launcher-section">
            <div class="launcher-section-header">
              <span>Demo Projects</span>
            </div>
            <div class="launcher-demo-list">
              <button class="launcher-demo-item" data-action="demo-platformer">
                <span class="launcher-demo-name">Platformer</span>
                <span class="launcher-demo-desc">WASD movement with bounce</span>
              </button>
              <button class="launcher-demo-item" data-action="demo-shooter">
                <span class="launcher-demo-name">Top-Down Shooter</span>
                <span class="launcher-demo-desc">Mouse aim and shoot</span>
              </button>
              <button class="launcher-demo-item" data-action="demo-particles">
                <span class="launcher-demo-name">Particle Effects</span>
                <span class="launcher-demo-desc">Visual particle system</span>
              </button>
            </div>
          </div>
          ${recent.length ? `
          <div class="launcher-section">
            <div class="launcher-section-header">
              <span>Recent Projects</span>
              <button class="launcher-clear-recent">Clear All</button>
            </div>
            <div class="launcher-recent-list">
              ${recent.map((p, i) => `
                <button class="launcher-recent-item" data-action="recent" data-index="${i}">
                  <span class="launcher-recent-name">${this._escape(p.name)}</span>
                  <span class="launcher-recent-path">${this._escape(p.path)}</span>
                  <span class="launcher-recent-date">${this._timeAgo(p.lastOpened)}</span>
                </button>
              `).join('')}
            </div>
          </div>
          ` : ''}
          <div class="launcher-footer">
            <label class="launcher-checkbox">
              <input type="checkbox" ${showOnStartup ? 'checked' : ''} id="launcher-show-startup">
              Show this screen on startup
            </label>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(this.overlay);

    this.overlay.querySelector('.modal-close').addEventListener('click', () => this.hide());
    this.overlay.addEventListener('click', (e) => { if (e.target === this.overlay) this.hide(); });

    this.overlay.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'recent') {
          const idx = parseInt(btn.dataset.index);
          const project = recent[idx];
          if (project) this.onAction('open-recent', project);
        } else {
          this.onAction(action);
        }
        this.hide();
      });
    });

    const clearBtn = this.overlay.querySelector('.launcher-clear-recent');
    if (clearBtn) clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      localStorage.removeItem('nodeify_recent_projects');
      this.hide();
      this.show();
    });

    this.overlay.querySelector('#launcher-show-startup').addEventListener('change', (e) => {
      localStorage.setItem('nodeify_show_launcher', e.target.checked ? 'true' : 'false');
    });
  }

  hide() {
    if (this.overlay) { this.overlay.remove(); this.overlay = null; }
  }

  addRecent(name, path) {
    let recent = this._getRecent();
    recent = recent.filter(r => r.path !== path);
    recent.unshift({ name, path, lastOpened: Date.now() });
    if (recent.length > 20) recent = recent.slice(0, 20);
    localStorage.setItem('nodeify_recent_projects', JSON.stringify(recent));
  }

  _getRecent() {
    try { return JSON.parse(localStorage.getItem('nodeify_recent_projects') || '[]'); }
    catch { return []; }
  }

  _timeAgo(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return mins + 'm ago';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    const days = Math.floor(hrs / 24);
    return days + 'd ago';
  }

  _escape(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
}
