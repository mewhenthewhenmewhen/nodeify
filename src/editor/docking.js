class DockingManager {
  constructor() {
    this.panels = {};
    this.splits = [];
    this.detachTargets = [];
    this._initResizeHandles();
    this._initDetachButtons();
    this._initTabBars();
  }

  _initResizeHandles() {
    document.querySelectorAll('.resize-handle').forEach(handle => {
      let startPos, startSize, target, direction, sibling;
      const dir = handle.dataset.direction;

      handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        direction = dir;
        target = document.getElementById(handle.dataset.target);
        if (!target) return;
        startPos = dir === 'horizontal' ? e.clientX : e.clientY;
        startSize = dir === 'horizontal' ? target.offsetWidth : target.offsetHeight;
        if (handle.dataset.sibling) sibling = document.getElementById(handle.dataset.sibling);

        const onMove = (ev) => {
          const delta = (dir === 'horizontal' ? ev.clientX : ev.clientY) - startPos;
          const newSize = Math.max(120, startSize + delta);
          if (dir === 'horizontal') {
            target.style.width = newSize + 'px';
            target.style.flex = 'none';
          } else {
            target.style.height = newSize + 'px';
            target.style.flex = 'none';
          }
          window.dispatchEvent(new Event('resize'));
        };

        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
        };

        document.body.style.cursor = dir === 'horizontal' ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });
  }

  _initDetachButtons() {
    document.querySelectorAll('.panel-detach').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const panel = btn.closest('.dock-panel');
        if (!panel) return;
        this.detachPanel(panel);
      });
    });
  }

  _initTabBars() {
    document.querySelectorAll('.tab-bar').forEach(bar => {
      bar.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', () => {
          const container = tab.closest('.dock-panel');
          if (!container) return;
          container.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const targetId = tab.dataset.tab;
          container.querySelectorAll('.tab-content').forEach(tc => {
            tc.style.display = tc.id === targetId ? '' : 'none';
          });
        });
      });
    });
  }

  detachPanel(panel) {
    const title = panel.querySelector('.tab-btn.active')?.textContent || 'Panel';
    const content = panel.querySelector('.tab-content:not([style*="none"])') || panel.querySelector('.tab-content');
    if (!content) return;

    const win = window.open('', '_blank', 'width=600,height=400,menubar=no,toolbar=no');
    if (!win) { alert('Pop-up blocked. Allow pop-ups for Nodeify.'); return; }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map(el => el.outerHTML).join('\n');
    win.document.write(`<!DOCTYPE html><html><head><title>Nodeify - ${title}</title>${styles}</head><body style="margin:0;overflow:hidden;height:100vh;display:flex;flex-direction:column;">
      <div style="padding:6px 10px;background:#1b1f27;border-bottom:1px solid #2d333b;font-size:11px;color:#8b949e;display:flex;justify-content:space-between;align-items:center;cursor:move;-webkit-app-region:drag;">
        <span>${title}</span><button onclick="window.close()" style="background:none;border:none;color:#8b949e;cursor:pointer;font-size:14px;-webkit-app-region:no-drag;">&times;</button>
      </div>
      <div id="content" style="flex:1;overflow:auto;"></div>
    </body></html>`);

    const clone = content.cloneNode(true);
    clone.style.display = '';
    clone.style.height = '100%';
    win.document.getElementById('content').appendChild(clone);

    content.style.display = 'none';
    panel.querySelector('.tab-btn.active')?.classList.remove('active');

    const remaining = panel.querySelectorAll('.tab-content');
    const visibleRemaining = Array.from(remaining).filter(el => el.style.display !== 'none');
    if (visibleRemaining.length === 0) {
      const firstVisible = panel.querySelector('.tab-btn');
      if (firstVisible) firstVisible.click();
    }
  }

  collapsePanel(panelId) {
    const panel = document.getElementById(panelId);
    if (panel) {
      panel.dataset.collapsed = panel.dataset.collapsed === 'true' ? 'false' : 'true';
      const body = panel.querySelector('.panel-body, .tab-contents');
      if (body) body.style.display = panel.dataset.collapsed === 'true' ? 'none' : '';
      window.dispatchEvent(new Event('resize'));
    }
  }

  togglePanel(panelId) {
    const panel = document.getElementById(panelId);
    if (panel) {
      const isHidden = panel.style.display === 'none';
      panel.style.display = isHidden ? '' : 'none';
      window.dispatchEvent(new Event('resize'));
    }
  }
}
