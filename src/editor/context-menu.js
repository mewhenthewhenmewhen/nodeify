class ContextMenu {
  constructor() {
    this.el = null;
    this._onClose = this._onClose.bind(this);
  }

  show(x, y, items) {
    this.hide();
    this.el = document.createElement('div');
    this.el.className = 'ctx-menu';
    this._build(items, this.el);
    document.body.appendChild(this.el);
    this._position(x, y);
    setTimeout(() => document.addEventListener('click', this._onClose, { once: true }), 0);
  }

  hide() {
    if (this.el) { this.el.remove(); this.el = null; }
  }

  _onClose() { this.hide(); }

  _build(items, container) {
    for (const item of items) {
      if (item.type === 'separator') {
        container.appendChild(Object.assign(document.createElement('div'), { className: 'ctx-menu-sep' }));
        continue;
      }
      const entry = document.createElement('div');
      entry.className = 'ctx-menu-item' + (item.disabled ? ' disabled' : '');
      if (item.checked) entry.classList.add('checked');

      if (item.icon) {
        const icon = document.createElement('span');
        icon.className = 'ctx-icon';
        icon.textContent = item.icon;
        entry.appendChild(icon);
      }

      const lbl = document.createElement('span');
      lbl.className = 'ctx-label';
      lbl.textContent = item.label;
      entry.appendChild(lbl);

      if (item.shortcut) {
        const sc = document.createElement('span');
        sc.className = 'ctx-shortcut';
        sc.textContent = item.shortcut;
        entry.appendChild(sc);
      }

      if (item.submenu) {
        const arrow = document.createElement('span');
        arrow.className = 'ctx-arrow';
        arrow.textContent = '\u25B6';
        entry.appendChild(arrow);

        const sub = document.createElement('div');
        sub.className = 'ctx-submenu';
        if (item.submenuSearch) {
          const search = document.createElement('input');
          search.type = 'text';
          search.className = 'ctx-search';
          search.placeholder = 'Search...';
          search.addEventListener('input', () => {
            const q = search.value.toLowerCase();
            sub.querySelectorAll('.ctx-menu-item').forEach(si => {
              si.style.display = q && !si.textContent.toLowerCase().includes(q) ? 'none' : '';
            });
          });
          sub.appendChild(search);
        }
        this._build(item.submenu, sub);
        entry.appendChild(sub);
        entry.classList.add('has-submenu');
      }

      if (!item.disabled && item.action) {
        entry.addEventListener('click', (e) => {
          e.stopPropagation();
          this.hide();
          item.action();
        });
      }

      container.appendChild(entry);
    }
  }

  _position(x, y) {
    if (!this.el) return;
    const r = this.el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    let px = x, py = y;
    if (x + r.width > vw) px = vw - r.width - 4;
    if (y + r.height > vh) py = vh - r.height - 4;
    if (px < 0) px = 4;
    if (py < 0) py = 4;
    this.el.style.left = px + 'px';
    this.el.style.top = py + 'px';
  }
}
