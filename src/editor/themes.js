class ThemeManager {
  constructor() {
    this.themes = {};
    this.currentTheme = null;
    this._loadBuiltin();
  }

  _loadBuiltin() {
    this.themes['dark'] = {
      name: 'Dark', author: 'Nodeify',
      colors: {
        'bg-0': '#171a21', 'bg-1': '#1e2128', 'bg-2': '#262a33', 'bg-3': '#2e323c', 'bg-4': '#363b47',
        'accent': '#4a9eff', 'accent-dim': '#2d6bbf', 'accent-bg': '#4a9eff18',
        'text': '#cfd8dc', 'text-dim': '#607d8b', 'text-bright': '#eceff1',
        'border': '#2a2f3a', 'border-light': '#353b48',
        'green': '#4caf50', 'red': '#e53935', 'orange': '#fb8c00', 'yellow': '#fdd835',
        'purple': '#ab47bc', 'cyan': '#00acc1', 'pink': '#ec407a',
      }
    };
    this.themes['light'] = {
      name: 'Light', author: 'Nodeify',
      colors: {
        'bg-0': '#f5f5f5', 'bg-1': '#ffffff', 'bg-2': '#e8e8e8', 'bg-3': '#d0d0d0', 'bg-4': '#b0b0b0',
        'accent': '#1976d2', 'accent-dim': '#1565c0', 'accent-bg': '#1976d218',
        'text': '#212121', 'text-dim': '#757575', 'text-bright': '#000000',
        'border': '#d0d0d0', 'border-light': '#c0c0c0',
        'green': '#388e3c', 'red': '#d32f2f', 'orange': '#f57c00', 'yellow': '#fbc02d',
        'purple': '#7b1fa2', 'cyan': '#00838f', 'pink': '#c2185b',
      }
    };
    this.themes['high-contrast'] = {
      name: 'High Contrast', author: 'Nodeify',
      colors: {
        'bg-0': '#000000', 'bg-1': '#0a0a0a', 'bg-2': '#1a1a1a', 'bg-3': '#2a2a2a', 'bg-4': '#3a3a3a',
        'accent': '#00bfff', 'accent-dim': '#0099cc', 'accent-bg': '#00bfff22',
        'text': '#ffffff', 'text-dim': '#aaaaaa', 'text-bright': '#ffffff',
        'border': '#555555', 'border-light': '#666666',
        'green': '#00ff00', 'red': '#ff0000', 'orange': '#ff8800', 'yellow': '#ffff00',
        'purple': '#ff00ff', 'cyan': '#00ffff', 'pink': '#ff66cc',
      }
    };
  }

  apply(themeName) {
    const theme = this.themes[themeName];
    if (!theme) return;
    this.currentTheme = themeName;
    const root = document.documentElement;
    for (const [key, value] of Object.entries(theme.colors)) {
      root.style.setProperty('--' + key, value);
    }
    localStorage.setItem('nodeify_theme', themeName);
  }

  getTheme(name) { return this.themes[name]; }
  getThemes() { return Object.keys(this.themes); }
  getCurrent() { return this.currentTheme; }

  importTheme(json) {
    try {
      const theme = typeof json === 'string' ? JSON.parse(json) : json;
      if (theme.name && theme.colors) {
        this.themes[theme.name.toLowerCase().replace(/\s+/g, '-')] = theme;
        return true;
      }
    } catch {}
    return false;
  }

  exportTheme(name) {
    const theme = this.themes[name];
    return theme ? JSON.stringify(theme, null, 2) : null;
  }
}
