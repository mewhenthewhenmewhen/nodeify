class ShortcutsEditor {
  constructor() {
    this.shortcuts = {
      undo: { key: 'Ctrl+Z', label: 'Undo' },
      redo: { key: 'Ctrl+Y', label: 'Redo' },
      copy: { key: 'Ctrl+C', label: 'Copy' },
      cut: { key: 'Ctrl+X', label: 'Cut' },
      paste: { key: 'Ctrl+V', label: 'Paste' },
      duplicate: { key: 'Ctrl+D', label: 'Duplicate' },
      delete: { key: 'Delete', label: 'Delete' },
      save: { key: 'Ctrl+S', label: 'Save' },
      open: { key: 'Ctrl+O', label: 'Open' },
      play: { key: 'Ctrl+Enter', label: 'Play / Stop' },
      stop: { key: 'Ctrl+.', label: 'Stop' },
      step: { key: 'Ctrl+]', label: 'Step' },
      frameSelected: { key: 'F', label: 'Frame Selected' },
      snapGrid: { key: 'G', label: 'Toggle Snap' },
      toggleGrid: { key: 'Ctrl+G', label: 'Toggle Grid' },
      zoomIn: { key: 'Ctrl+=', label: 'Zoom In' },
      zoomOut: { key: 'Ctrl+-', label: 'Zoom Out' },
      zoomReset: { key: 'Ctrl+0', label: 'Reset Zoom' },
      findReplace: { key: 'Ctrl+H', label: 'Find & Replace' },
      addNode: { key: 'Ctrl+A', label: 'Add Node (search)' },
      deselect: { key: 'Escape', label: 'Deselect / Close' },
    };
    this.overlay = null;
    this.recording = null;
    this.onShortcutChanged = null;
  }

  getShortcut(action) {
    return this.shortcuts[action]?.key || '';
  }

  matchShortcut(e, action) {
    const shortcut = this.shortcuts[action];
    if (!shortcut) return false;
    return this._matchKeyCombo(e, shortcut.key);
  }

  _matchKeyCombo(e, combo) {
    const parts = combo.split('+').map(s => s.trim().toLowerCase());
    const needCtrl = parts.includes('ctrl');
    const needShift = parts.includes('shift');
    const needAlt = parts.includes('alt');
    const key = parts.find(p => !['ctrl', 'shift', 'alt'].includes(p));

    const ctrlOk = needCtrl === (e.ctrlKey || e.metaKey);
    const shiftOk = needShift === e.shiftKey;
    const altOk = needAlt === e.altKey;
    const keyOk = e.key.toLowerCase() === key || e.code.toLowerCase() === key;

    return ctrlOk && shiftOk && altOk && keyOk;
  }

  show(onChange) {
    this.onShortcutChanged = onChange;
    if (this.overlay) this.overlay.remove();

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-overlay';
    this.overlay.innerHTML = `
      <div class="modal" style="min-width:500px;max-height:70vh">
        <div class="modal-header">
          <span class="modal-title">Keyboard Shortcuts</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="padding:0">
          <div style="font-size:10px;color:var(--text-dim);padding:8px 16px;border-bottom:1px solid var(--border)">
            Click a shortcut to record a new key combination. Press Escape to cancel.
          </div>
          <div id="shortcuts-list" style="max-height:50vh;overflow-y:auto">
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn" id="shortcuts-reset">Reset All</button>
          <button class="modal-btn modal-btn-primary" id="shortcuts-done">Done</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.overlay);
    this._renderList();

    this.overlay.querySelector('.modal-close').addEventListener('click', () => this.hide());
    this.overlay.querySelector('#shortcuts-done').addEventListener('click', () => this.hide());
    this.overlay.addEventListener('click', (e) => { if (e.target === this.overlay) this.hide(); });

    this.overlay.querySelector('#shortcuts-reset').addEventListener('click', () => {
      if (confirm('Reset all shortcuts to defaults?')) {
        location.reload();
      }
    });
  }

  _renderList() {
    const list = this.overlay.querySelector('#shortcuts-list');
    list.innerHTML = '';

    for (const [action, info] of Object.entries(this.shortcuts)) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;padding:6px 16px;border-bottom:1px solid var(--border);font-size:11px;gap:12px';

      const label = document.createElement('span');
      label.style.cssText = 'flex:1;color:var(--text)';
      label.textContent = info.label;
      row.appendChild(label);

      const keyBtn = document.createElement('button');
      keyBtn.className = this.recording === action ? 'prop-input recording-shortcut' : 'prop-input';
      keyBtn.style.cssText = 'width:120px;text-align:center;cursor:pointer;background:var(--bg-2);border:1px solid var(--border);padding:3px 6px;border-radius:var(--radius);color:var(--text);font-size:10px;font-family:monospace';
      keyBtn.textContent = this.recording === action ? 'Press keys...' : info.key;
      if (this.recording === action) {
        keyBtn.style.borderColor = 'var(--accent)';
        keyBtn.style.background = 'var(--accent-bg)';
      }

      keyBtn.addEventListener('click', () => {
        this.recording = action;
        this._renderList();

        const handler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.key === 'Escape') {
            this.recording = null;
            this._renderList();
            document.removeEventListener('keydown', handler, true);
            return;
          }

          const parts = [];
          if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
          if (e.shiftKey) parts.push('Shift');
          if (e.altKey) parts.push('Alt');

          let key = e.key;
          if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
            key = null;
          } else {
            if (key.length === 1) key = key.toUpperCase();
            else key = key;
          }

          if (key) {
            parts.push(key);
            const combo = parts.join('+');
            this.shortcuts[action].key = combo;
            this.recording = null;
            this._renderList();
            if (this.onShortcutChanged) this.onShortcutChanged(action, combo);
            document.removeEventListener('keydown', handler, true);
          }
        };

        document.addEventListener('keydown', handler, true);
      });

      row.appendChild(keyBtn);
      list.appendChild(row);
    }
  }

  hide() {
    this.recording = null;
    if (this.overlay) { this.overlay.remove(); this.overlay = null; }
  }
}
