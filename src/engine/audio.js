class AudioManager {
  constructor() {
    this.ctx = null;
    this.sounds = {};
    this.channels = {};
    this.masterVolume = 1.0;
    this.globalMuted = false;
    this._activeOscillators = new Map();
    this._audioBuffers = new Map();
  }

  _ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  playTone(frequency, duration, type, volume, channel) {
    const ctx = this._ensureContext();
    const vol = Math.max(0, Math.min(1, (volume || 0.1) * this.masterVolume));
    if (vol === 0 || this.globalMuted) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = frequency || 440;
    gain.gain.value = vol;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (duration || 0.2));
    osc.stop(ctx.currentTime + (duration || 0.2) + 0.01);

    const id = `osc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this._activeOscillators.set(id, { osc, gain });
    osc.onended = () => this._activeOscillators.delete(id);
    return id;
  }

  stopAllOscillators() {
    for (const [id, { osc, gain }] of this._activeOscillators) {
      try {
        gain.gain.cancelScheduledValues(this.ctx.currentTime);
        gain.gain.setValueAtTime(gain.gain.value, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
        osc.stop(this.ctx.currentTime + 0.06);
      } catch {}
    }
    this._activeOscillators.clear();
  }

  async loadAudio(name, url) {
    try {
      const ctx = this._ensureContext();
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      this._audioBuffers.set(name, audioBuffer);
      return true;
    } catch {
      return false;
    }
  }

  playAudio(name, volume = 1.0, loop = false, channel = 'default') {
    const ctx = this._ensureContext();
    const buffer = this._audioBuffers.get(name);
    if (!buffer) return null;

    const vol = Math.max(0, Math.min(1, volume * this.masterVolume));
    if (vol === 0 || this.globalMuted) return null;

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = vol;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    const id = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (!this.channels[channel]) this.channels[channel] = new Map();
    this.channels[channel].set(id, { source, gain });

    source.onended = () => {
      if (this.channels[channel]) this.channels[channel].delete(id);
    };

    return id;
  }

  stopAudio(id, channel = 'default') {
    const ch = this.channels[channel];
    if (!ch) return;
    const entry = ch.get(id);
    if (entry) {
      try { entry.source.stop(); } catch {}
      ch.delete(id);
    }
  }

  stopChannel(channel) {
    const ch = this.channels[channel];
    if (!ch) return;
    for (const [id, { source }] of ch) {
      try { source.stop(); } catch {}
    }
    ch.clear();
  }

  stopAll() {
    this.stopAllOscillators();
    for (const channel of Object.values(this.channels)) {
      for (const [, { source }] of channel) {
        try { source.stop(); } catch {}
      }
      channel.clear();
    }
  }

  setVolume(id, volume, channel = 'default') {
    const ch = this.channels[channel];
    if (!ch) return;
    const entry = ch.get(id);
    if (entry) {
      entry.gain.gain.setValueAtTime(
        Math.max(0, Math.min(1, volume * this.masterVolume)),
        this.ctx.currentTime
      );
    }
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  setMuted(muted) {
    this.globalMuted = muted;
    if (muted) this.stopAll();
  }

  getState() {
    let totalActive = this._activeOscillators.size;
    for (const ch of Object.values(this.channels)) totalActive += ch.size;
    return {
      masterVolume: this.masterVolume,
      muted: this.globalMuted,
      activeSounds: totalActive,
      channels: Object.fromEntries(
        Object.entries(this.channels).map(([k, v]) => [k, v.size])
      ),
    };
  }
}
