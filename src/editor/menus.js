class MenuBar {
  constructor() {
    this.menus = {};
    this.openMenu = null;
    this._build();
    this._setupGlobalClose();
  }

  _build() {
    const bar = document.getElementById('menu-bar');
    if (!bar) return;

    const defs = [
      { id: 'file', label: 'File', items: [
        { label: 'New Project', shortcut: 'Ctrl+N', action: 'new' },
        { type: 'separator' },
        { label: 'Open...', shortcut: 'Ctrl+O', action: 'open' },
        { label: 'Save', shortcut: 'Ctrl+S', action: 'save' },
        { label: 'Save As...', shortcut: 'Ctrl+Shift+S', action: 'saveAs' },
        { type: 'separator' },
        { label: 'Export as JSON', action: 'export' },
        { label: 'Import JSON...', action: 'import' },
        { type: 'separator' },
        { label: 'Project Settings...', action: 'projectSettings' },
        { type: 'separator' },
        { label: 'Exit', action: 'exit' },
      ]},
      { id: 'edit', label: 'Edit', items: [
        { label: 'Undo', shortcut: 'Ctrl+Z', action: 'undo', disabled: true },
        { label: 'Redo', shortcut: 'Ctrl+Y', action: 'redo', disabled: true },
        { type: 'separator' },
        { label: 'Cut', shortcut: 'Ctrl+X', action: 'cut', disabled: true },
        { label: 'Copy', shortcut: 'Ctrl+C', action: 'copy' },
        { label: 'Paste', shortcut: 'Ctrl+V', action: 'paste' },
        { label: 'Delete', shortcut: 'Del', action: 'delete' },
        { type: 'separator' },
        { label: 'Select All', shortcut: 'Ctrl+A', action: 'selectAll' },
        { label: 'Duplicate', shortcut: 'Ctrl+D', action: 'duplicate' },
        { type: 'separator' },
        { label: 'Find & Replace', shortcut: 'Ctrl+H', action: 'findReplace' },
        { label: 'Keyboard Shortcuts...', action: 'shortcuts' },
      ]},
      { id: 'view', label: 'View', items: [
        { label: 'Zoom In', shortcut: 'Ctrl++', action: 'zoomIn' },
        { label: 'Zoom Out', shortcut: 'Ctrl+-', action: 'zoomOut' },
        { label: 'Reset Zoom', shortcut: 'Ctrl+0', action: 'zoomReset' },
        { type: 'separator' },
        { label: 'Toggle Grid', action: 'toggleGrid' },
        { label: 'Snap to Grid', action: 'snapGrid', checkable: true },
        { type: 'separator' },
        { label: 'Node Library', action: 'togglePalette', checkable: true, checked: true },
        { label: 'Inspector', action: 'toggleInspector', checkable: true, checked: true },
        { label: 'Game View', action: 'toggleGameView', checkable: true, checked: true },
        { label: 'Asset Browser', action: 'toggleAssets', checkable: true, checked: true },
        { label: 'Output', action: 'toggleOutput', checkable: true, checked: true },
      ]},
      { id: 'project', label: 'Project', items: [
        { label: 'Project Settings...', action: 'projectSettings' },
        { type: 'separator' },
        { label: 'Tile Map Editor...', action: 'tileMapEditor' },
        { label: 'Animation Timeline...', action: 'animationTimeline' },
        { type: 'separator' },
        { label: 'Export Project...', action: 'exportProject' },
      ]},
      { id: 'run', label: 'Run', items: [
        { label: 'Play', shortcut: 'Ctrl+Enter', action: 'play' },
        { label: 'Stop', shortcut: 'Ctrl+.', action: 'stop' },
        { label: 'Step Forward', shortcut: 'Ctrl+]', action: 'step' },
        { type: 'separator' },
        { label: 'Reload', shortcut: 'Ctrl+R', action: 'reload' },
      ]},
      { id: 'help', label: 'Help', items: [
        { label: 'Documentation', action: 'docs' },
        { label: 'Keyboard Shortcuts', action: 'shortcuts' },
        { type: 'separator' },
        { label: 'Check for Updates...', action: 'checkUpdates' },
        { type: 'separator' },
        { label: 'About Nodeify', action: 'about' },
      ]},
    ];

    for (const def of defs) {
      const menuEl = document.createElement('div');
      menuEl.className = 'menu-item';
      menuEl.dataset.menu = def.id;

      const label = document.createElement('span');
      label.className = 'menu-label';
      label.textContent = def.label;
      menuEl.appendChild(label);

      const dropdown = document.createElement('div');
      dropdown.className = 'menu-dropdown';

      for (const item of def.items) {
        if (item.type === 'separator') {
          dropdown.appendChild(Object.assign(document.createElement('div'), { className: 'menu-sep' }));
          continue;
        }
        const entry = document.createElement('div');
        entry.className = 'menu-entry' + (item.disabled ? ' disabled' : '');
        if (item.checkable) entry.classList.add('checkable');
        if (item.checked) entry.classList.add('checked');

        const lbl = document.createElement('span');
        lbl.className = 'me-label';
        lbl.textContent = item.label;
        entry.appendChild(lbl);

        if (item.shortcut) {
          const sc = document.createElement('span');
          sc.className = 'me-shortcut';
          sc.textContent = item.shortcut;
          entry.appendChild(sc);
        }

        if (item.checkable) {
          const check = document.createElement('span');
          check.className = 'me-check';
          check.textContent = item.checked ? '\u2713' : '';
          entry.prepend(check);
        }

        entry.dataset.action = item.action;
        if (!item.disabled) {
          entry.addEventListener('click', (e) => {
            e.stopPropagation();
            this.close();
            window.dispatchEvent(new CustomEvent('menu-action', { detail: { action: item.action } }));
          });
        }
        dropdown.appendChild(entry);
      }

      menuEl.appendChild(dropdown);

      menuEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.openMenu === def.id) { this.close(); return; }
        this.open(def.id);
      });

      menuEl.addEventListener('mouseenter', () => {
        if (this.openMenu && this.openMenu !== def.id) this.open(def.id);
      });

      bar.appendChild(menuEl);
      this.menus[def.id] = menuEl;
    }
  }

  open(menuId) {
    this.close();
    const el = this.menus[menuId];
    if (el) {
      el.classList.add('open');
      this.openMenu = menuId;
    }
  }

  close() {
    for (const el of Object.values(this.menus)) el.classList.remove('open');
    this.openMenu = null;
  }

  _setupGlobalClose() {
    document.addEventListener('click', () => this.close());
  }

  setCheckState(action, checked) {
    document.querySelectorAll(`.menu-entry[data-action="${action}"] .me-check`).forEach(el => {
      el.textContent = checked ? '\u2713' : '';
      el.closest('.menu-entry')?.classList.toggle('checked', checked);
    });
  }
}
