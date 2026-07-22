class AnimationTimeline {
  constructor(container) {
    this.container = container;
    this.animations = {};
    this.currentAnimation = null;
    this.currentTime = 0;
    this.isPlaying = false;
    this.playbackSpeed = 1.0;
    this.selectedKeyframe = null;
    this.playInterval = null;
    this.onChange = null;
  }

  createAnimation(name) {
    this.animations[name] = {
      name,
      duration: 2.0,
      loop: false,
      keyframes: [],
    };
    this.currentAnimation = name;
    return this.animations[name];
  }

  addKeyframe(animName, time, property, value, easing) {
    const anim = this.animations[animName || this.currentAnimation];
    if (!anim) return;

    const existing = anim.keyframes.find(
      kf => kf.time === time && kf.property === property
    );
    if (existing) {
      existing.value = value;
      existing.easing = easing || 'linear';
    } else {
      anim.keyframes.push({
        time,
        property,
        value,
        easing: easing || 'linear',
        id: Date.now() + Math.random(),
      });
      anim.keyframes.sort((a, b) => a.time - b.time);
    }
  }

  removeKeyframe(animName, keyframeId) {
    const anim = this.animations[animName || this.currentAnimation];
    if (!anim) return;
    anim.keyframes = anim.keyframes.filter(kf => kf.id !== keyframeId);
  }

  evaluate(animName, time) {
    const anim = this.animations[animName || this.currentAnimation];
    if (!anim) return {};

    const t = anim.loop ? time % anim.duration : Math.min(time, anim.duration);
    const properties = {};
    const props = [...new Set(anim.keyframes.map(kf => kf.property))];

    for (const prop of props) {
      const kfs = anim.keyframes.filter(kf => kf.property === prop);
      if (kfs.length === 0) continue;
      if (kfs.length === 1) {
        properties[prop] = kfs[0].value;
        continue;
      }

      let before = kfs[0];
      let after = kfs[kfs.length - 1];
      for (let i = 0; i < kfs.length - 1; i++) {
        if (t >= kfs[i].time && t <= kfs[i + 1].time) {
          before = kfs[i];
          after = kfs[i + 1];
          break;
        }
      }

      if (t <= before.time) { properties[prop] = before.value; continue; }
      if (t >= after.time) { properties[prop] = after.value; continue; }

      const range = after.time - before.time;
      const progress = range > 0 ? (t - before.time) / range : 0;
      const easedProgress = this._applyEasing(progress, after.easing || 'linear');

      if (typeof before.value === 'number' && typeof after.value === 'number') {
        properties[prop] = before.value + (after.value - before.value) * easedProgress;
      } else {
        properties[prop] = progress < 0.5 ? before.value : after.value;
      }
    }

    return properties;
  }

  _applyEasing(t, easing) {
    switch (easing) {
      case 'linear': return t;
      case 'ease-in': return t * t;
      case 'ease-out': return t * (2 - t);
      case 'ease-in-out': return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      case 'bounce': {
        if (t < 1 / 2.75) return 7.5625 * t * t;
        if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
        if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
        return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
      }
      case 'elastic': return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t - 0.1) * 5 * Math.PI) + 1;
      default: return t;
    }
  }

  play(callback) {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.playInterval = setInterval(() => {
      const anim = this.animations[this.currentAnimation];
      if (!anim) return;
      this.currentTime += (1 / 60) * this.playbackSpeed;
      if (this.currentTime >= anim.duration) {
        if (anim.loop) {
          this.currentTime = this.currentTime % anim.duration;
        } else {
          this.stop();
        }
      }
      if (callback) callback(this.evaluate(null, this.currentTime));
    }, 1000 / 60);
  }

  stop() {
    this.isPlaying = false;
    if (this.playInterval) {
      clearInterval(this.playInterval);
      this.playInterval = null;
    }
  }

  setTime(time) {
    const anim = this.animations[this.currentAnimation];
    if (anim) {
      this.currentTime = Math.max(0, Math.min(anim.duration, time));
    }
  }

  showEditor(callback) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const anim = this.animations[this.currentAnimation] || this.createAnimation('default');

    overlay.innerHTML = `
      <div class="modal" style="min-width:650px;max-height:80vh">
        <div class="modal-header">
          <span class="modal-title">Animation Timeline</span>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="padding:8px 12px">
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
            <div class="prop-group" style="flex:0 0 auto">
              <label class="prop-label">Animation</label>
              <select class="prop-input" id="anim-select" style="width:120px">
                ${Object.keys(this.animations).map(n => `<option value="${n}" ${n === this.currentAnimation ? 'selected' : ''}>${n}</option>`).join('')}
                <option value="__new__">+ New Animation</option>
              </select>
            </div>
            <div class="prop-group" style="flex:0 0 auto">
              <label class="prop-label">Duration</label>
              <input type="number" class="prop-input" id="anim-dur" value="${anim.duration}" min="0.1" max="300" step="0.1" style="width:70px">
            </div>
            <div class="prop-group" style="flex:0 0 auto">
              <label class="prop-label">Loop</label>
              <select class="prop-input" id="anim-loop" style="width:60px">
                <option value="false" ${!anim.loop ? 'selected' : ''}>No</option>
                <option value="true" ${anim.loop ? 'selected' : ''}>Yes</option>
              </select>
            </div>
            <div style="flex:1"></div>
            <button class="modal-btn" id="anim-play-btn" style="margin-top:14px">${this.isPlaying ? 'Stop' : 'Play'}</button>
          </div>
          <div style="position:relative;border:1px solid var(--border);border-radius:var(--radius);overflow:hidden">
            <div id="timeline-track" style="height:200px;background:var(--bg-0);overflow:auto">
              <canvas id="timeline-canvas" style="display:block"></canvas>
            </div>
          </div>
          <div style="display:flex;gap:4px;margin-top:8px">
            <button class="modal-btn" id="anim-add-kf">Add Keyframe</button>
            <button class="modal-btn" id="anim-delete-kf">Delete Selected</button>
            <div style="flex:1"></div>
            <button class="modal-btn modal-btn-primary" id="anim-save">Save & Close</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const canvas = overlay.querySelector('#timeline-canvas');
    const trackEl = overlay.querySelector('#timeline-track');
    const ctx = canvas.getContext('2d');

    const drawTimeline = () => {
      const w = trackEl.clientWidth;
      const h = 200;
      canvas.width = w;
      canvas.height = h;

      ctx.fillStyle = '#1a1d23';
      ctx.fillRect(0, 0, w, h);

      const pxPerSec = 100;
      const headerH = 24;

      ctx.fillStyle = '#1e2128';
      ctx.fillRect(0, 0, w, headerH);
      ctx.strokeStyle = '#2a2f3a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, headerH);
      ctx.lineTo(w, headerH);
      ctx.stroke();

      for (let t = 0; t <= anim.duration; t += 0.5) {
        const x = t * pxPerSec + 60;
        ctx.fillStyle = '#607d8b';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(t.toFixed(1) + 's', x, 14);

        ctx.strokeStyle = t % 1 === 0 ? '#363b47' : '#2a2f3a';
        ctx.beginPath();
        ctx.moveTo(x, headerH);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      const props = [...new Set(anim.keyframes.map(kf => kf.property))];
      let rowY = headerH + 4;

      for (const prop of props) {
        ctx.fillStyle = '#607d8b';
        ctx.font = '9px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(prop, 4, rowY + 12);

        const kfs = anim.keyframes.filter(kf => kf.property === prop);
        for (const kf of kfs) {
          const x = kf.time * pxPerSec + 60;
          const y = rowY + 6;
          const selected = this.selectedKeyframe === kf.id;

          ctx.fillStyle = selected ? '#4a9eff' : '#e91e63';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 6, y + 6);
          ctx.lineTo(x, y + 12);
          ctx.lineTo(x - 6, y + 6);
          ctx.closePath();
          ctx.fill();

          if (selected) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        rowY += 22;
      }

      const cursorX = this.currentTime * pxPerSec + 60;
      ctx.strokeStyle = '#4a9eff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cursorX, headerH);
      ctx.lineTo(cursorX, h);
      ctx.stroke();
    };

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const headerH = 24;
      const pxPerSec = 100;

      if (my < headerH) {
        this.setTime(Math.max(0, (mx - 60) / pxPerSec));
        drawTimeline();
        return;
      }

      const props = [...new Set(anim.keyframes.map(kf => kf.property))];
      let rowY = headerH + 4;
      for (const prop of props) {
        const kfs = anim.keyframes.filter(kf => kf.property === prop);
        for (const kf of kfs) {
          const kx = kf.time * pxPerSec + 60;
          const ky = rowY + 6;
          if (Math.abs(mx - kx) < 8 && Math.abs(my - ky) < 8) {
            this.selectedKeyframe = kf.id;
            drawTimeline();
            return;
          }
        }
        rowY += 22;
      }
      this.selectedKeyframe = null;
      drawTimeline();
    });

    overlay.querySelector('#anim-play-btn').addEventListener('click', () => {
      if (this.isPlaying) {
        this.stop();
      } else {
        this.play(() => drawTimeline());
      }
      overlay.querySelector('#anim-play-btn').textContent = this.isPlaying ? 'Stop' : 'Play';
    });

    overlay.querySelector('#anim-add-kf').addEventListener('click', () => {
      const prop = prompt('Property name (e.g., x, y, scaleX, opacity):');
      if (prop) {
        const val = parseFloat(prompt('Value:', '0')) || 0;
        this.addKeyframe(null, this.currentTime, prop, val);
        drawTimeline();
      }
    });

    overlay.querySelector('#anim-delete-kf').addEventListener('click', () => {
      if (this.selectedKeyframe) {
        this.removeKeyframe(null, this.selectedKeyframe);
        this.selectedKeyframe = null;
        drawTimeline();
      }
    });

    overlay.querySelector('#anim-dur').addEventListener('change', (e) => {
      anim.duration = parseFloat(e.target.value) || 1;
      drawTimeline();
    });

    overlay.querySelector('#anim-loop').addEventListener('change', (e) => {
      anim.loop = e.target.value === 'true';
    });

    overlay.querySelector('#anim-select').addEventListener('change', (e) => {
      if (e.target.value === '__new__') {
        const name = prompt('Animation name:');
        if (name) {
          this.createAnimation(name);
          overlay.remove();
          this.showEditor(callback);
        }
        return;
      }
      this.currentAnimation = e.target.value;
      this.selectedKeyframe = null;
      drawTimeline();
    });

    overlay.querySelector('.modal-close').addEventListener('click', () => { this.stop(); overlay.remove(); });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) { this.stop(); overlay.remove(); } });

    overlay.querySelector('#anim-save').addEventListener('click', () => {
      this.stop();
      overlay.remove();
      if (callback) callback(this.animations);
    });

    drawTimeline();
  }

  destroy() {
    this.stop();
  }
}
