class NodeSearchPopup {
  constructor(onSelect) {
    this.onSelect = onSelect;
    this.el = null;
    this.input = null;
    this.list = null;
    this.activeIndex = 0;
    this.filteredItems = [];
    this._onKey = this._onKey.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  show(x, y) {
    this.hide();
    this.el = document.createElement('div');
    this.el.className = 'node-search-popup';

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.className = 'node-search-input';
    this.input.placeholder = 'Search nodes...';
    this.input.addEventListener('input', () => this._filter(this.input.value));
    this.input.addEventListener('keydown', this._onKey);
    this.el.appendChild(this.input);

    this.list = document.createElement('div');
    this.list.className = 'node-search-list';
    this.el.appendChild(this.list);

    document.body.appendChild(this.el);

    let px = x, py = y;
    const vw = window.innerWidth, vh = window.innerHeight;
    if (px + 280 > vw) px = vw - 284;
    if (py + 360 > vh) py = vh - 364;
    if (px < 0) px = 4;
    if (py < 0) py = 4;
    this.el.style.left = px + 'px';
    this.el.style.top = py + 'px';

    this._filter('');
    this.input.focus();
    setTimeout(() => document.addEventListener('mousedown', this._onBlur), 0);
  }

  hide() {
    if (this.el) {
      this.input.removeEventListener('keydown', this._onKey);
      document.removeEventListener('mousedown', this._onBlur);
      this.el.remove();
      this.el = null;
    }
  }

  _onBlur(e) {
    if (this.el && !this.el.contains(e.target)) this.hide();
  }

  _onKey(e) {
    if (e.key === 'Escape') { this.hide(); return; }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.activeIndex = Math.min(this.activeIndex + 1, this.filteredItems.length - 1);
      this._updateActive();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activeIndex = Math.max(this.activeIndex - 1, 0);
      this._updateActive();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (this.filteredItems[this.activeIndex]) {
        this.onSelect(this.filteredItems[this.activeIndex].type);
        this.hide();
      }
    }
  }

  _filter(query) {
    this.list.innerHTML = '';
    this.filteredItems = [];
    this.activeIndex = 0;
    const q = query.toLowerCase();
    const allDefs = { ...NODE_DEFS, ...EXTENSION_NODES };
    const allCats = { ...NODE_CATEGORIES, ...EXTENSION_CATEGORIES };

    for (const [catKey, catDef] of Object.entries(allCats)) {
      const catItems = [];
      for (const [nodeType, nodeDef] of Object.entries(allDefs)) {
        if (nodeDef.category !== catKey) continue;
        if (q && !nodeDef.label.toLowerCase().includes(q) && !nodeType.includes(q)) continue;
        catItems.push({ type: nodeType, def: nodeDef, cat: catDef });
      }
      if (!catItems.length) continue;

      const catHeader = document.createElement('div');
      catHeader.className = 'node-search-cat';
      catHeader.style.color = catDef.color;
      catHeader.textContent = catDef.label;
      this.list.appendChild(catHeader);

      for (const item of catItems) {
        this.filteredItems.push(item);
        const el = document.createElement('div');
        el.className = 'node-search-item';
        if (item.def.future) el.classList.add('future');
        el.innerHTML = `<span class="node-search-dot" style="background:${catDef.color}"></span>${item.def.label}`;
        el.addEventListener('click', () => { this.onSelect(item.type); this.hide(); });
        el.addEventListener('mouseenter', () => { this.activeIndex = this.filteredItems.indexOf(item); this._updateActive(); });
        this.list.appendChild(el);
      }
    }

    if (!this.filteredItems.length) {
      const empty = document.createElement('div');
      empty.className = 'node-search-item';
      empty.style.opacity = '0.4';
      empty.textContent = 'No nodes found';
      this.list.appendChild(empty);
    }
  }

  _updateActive() {
    const items = this.list.querySelectorAll('.node-search-item');
    items.forEach((el, i) => el.classList.toggle('active', i === this.activeIndex));
  }
}
