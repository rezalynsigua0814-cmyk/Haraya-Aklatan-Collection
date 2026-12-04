// shared/theme-manager.js
(function () {
  const THEME_STORAGE_KEY = 'haraya_ui_theme_v1';
  const DEFAULT_THEME_ID = 'warm-brown';

  const HARAYA_THEME_OPTIONS = {
    'warm-brown': {
      id: 'warm-brown',
      label: 'Warm Brown (Default)',
      shortLabel: 'Warm Brown',
      mode: 'dark',
      tokens: {
        '--bg-dark': '#0b0a09',
        '--bg-panel': 'rgba(16, 13, 11, 0.96)',
        '--bg-surface': 'rgba(22, 18, 15, 0.96)',
        '--bg-input': 'rgba(24, 20, 17, 0.96)',
        '--bg-nav': 'rgba(10, 10, 10, 0.96)',
        '--bg-drawer': '#0b0a09',
        '--text-cream': '#f5f2eb',
        '--text-muted': '#b8a696',
        '--accent-primary': '#f5f2eb',
        '--accent-glow': 'rgba(140, 98, 57, 0.45)',
        '--btn-brown': '#5c4033',
        '--btn-brown-hover': '#704f41',
        '--btn-text': '#f5f2eb',
        '--border-brown': '#8c6239',
        '--border-subtle': 'rgba(140, 98, 57, 0.35)',
        '--page-scrim': 'rgba(8, 6, 5, 0.52)',
        '--status-ok': '#4bb543',
        '--status-err': '#d9534f'
      }
    },
    'warm-brown-cream': {
      id: 'warm-brown-cream',
      label: 'Warm Brown & Cream',
      shortLabel: 'Warm Brown & Cream',
      mode: 'light',
      tokens: {
        '--bg-dark': '#efe6d8',
        '--bg-panel': 'rgba(248, 242, 233, 0.96)',
        '--bg-surface': 'rgba(242, 233, 219, 0.96)',
        '--bg-input': 'rgba(255, 251, 245, 0.98)',
        '--bg-nav': 'rgba(244, 236, 224, 0.97)',
        '--bg-drawer': '#f4ece0',
        '--text-cream': '#241912',
        '--text-muted': '#6b5342',
        '--accent-primary': '#5c4033',
        '--accent-glow': 'rgba(140, 98, 57, 0.28)',
        '--btn-brown': '#5c4033',
        '--btn-brown-hover': '#462f25',
        '--btn-text': '#fbf7f0',
        '--border-brown': '#8c6239',
        '--border-subtle': 'rgba(140, 98, 57, 0.42)',
        '--page-scrim': 'rgba(244, 236, 224, 0.72)',
        '--status-ok': '#2e7d32',
        '--status-err': '#b71c1c'
      }
    }
  };

  function injectThemeBaseStyles() {
    if (document.getElementById('haraya-theme-system-styles')) return;
    const style = document.createElement('style');
    style.id = 'haraya-theme-system-styles';
    style.textContent = `
      :root {
        --bg-surface: rgba(22, 18, 15, 0.96);
        --bg-nav: rgba(10, 10, 10, 0.96);
        --bg-drawer: #0b0a09;
        --btn-text: #f5f2eb;
        --border-subtle: rgba(140, 98, 57, 0.35);
        --page-scrim: rgba(8, 6, 5, 0.52);
      }

      body[data-theme="warm-brown-cream"] {
        background-blend-mode: normal;
      }

      body[data-theme="warm-brown-cream"] .navbar,
      body[data-theme="warm-brown-cream"] .dev-navbar {
        background: var(--bg-nav) !important;
        color: var(--text-cream) !important;
      }

      body[data-theme="warm-brown-cream"] .side-nav,
      body[data-theme="warm-brown-cream"] .dev-sidebar {
        background: var(--bg-drawer) !important;
        color: var(--text-cream) !important;
      }

      body[data-theme="warm-brown-cream"] .dev-panel,
      body[data-theme="warm-brown-cream"] .portal-box,
      body[data-theme="warm-brown-cream"] .book-card-ref,
      body[data-theme="warm-brown-cream"] .tx-card,
      body[data-theme="warm-brown-cream"] .portal-notif-card,
      body[data-theme="warm-brown-cream"] .header-dropdown,
      body[data-theme="warm-brown-cream"] .expandable-search-panel {
        background: var(--bg-panel) !important;
        color: var(--text-cream) !important;
      }

      body[data-theme="warm-brown-cream"] .menu-toggle-btn,
      body[data-theme="warm-brown-cream"] .search-toggle-btn,
      body[data-theme="warm-brown-cream"] .icon-action-btn,
      body[data-theme="warm-brown-cream"] .dev-btn,
      body[data-theme="warm-brown-cream"] .dev-select,
      body[data-theme="warm-brown-cream"] .tbl-btn,
      body[data-theme="warm-brown-cream"] .option-chip,
      body[data-theme="warm-brown-cream"] .scope-pill {
        background: var(--bg-surface) !important;
        color: var(--text-cream) !important;
      }

      body[data-theme="warm-brown-cream"] .dev-btn.primary,
      body[data-theme="warm-brown-cream"] .form-btn,
      body[data-theme="warm-brown-cream"] .card-action-btn,
      body[data-theme="warm-brown-cream"] .dev-nav-item.active,
      body[data-theme="warm-brown-cream"] .side-nav-item.active {
        background: var(--btn-brown) !important;
        color: var(--btn-text) !important;
      }

      body[data-theme="warm-brown-cream"] .dev-search-input,
      body[data-theme="warm-brown-cream"] .settings-field-group input,
      body[data-theme="warm-brown-cream"] .settings-field-group select,
      body[data-theme="warm-brown-cream"] .settings-field-group textarea,
      body[data-theme="warm-brown-cream"] .dev-field input,
      body[data-theme="warm-brown-cream"] .dev-field select,
      body[data-theme="warm-brown-cream"] .dev-field textarea {
        background: var(--bg-input) !important;
        color: var(--text-cream) !important;
      }

      /* Theme selector cards inside Settings -> Theme & Palette */
      .haraya-theme-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 14px;
        margin-top: 10px;
      }
      .haraya-theme-option-card {
        border: 1.5px solid var(--border-brown);
        border-radius: 10px;
        padding: 12px;
        background: var(--bg-surface);
        color: var(--text-cream);
        cursor: pointer;
        transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
        text-align: left;
      }
      .haraya-theme-option-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 18px var(--accent-glow);
      }
      .haraya-theme-option-card.active {
        border-color: var(--accent-primary);
        box-shadow: 0 0 0 2px var(--accent-glow);
      }
      .haraya-theme-swatch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .haraya-theme-dots {
        display: inline-flex;
        gap: 6px;
      }
      .haraya-theme-dot {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 1px solid rgba(140, 98, 57, 0.7);
      }
      .haraya-theme-option-title {
        font-size: 0.88rem;
        font-weight: 700;
      }
      .haraya-theme-option-sub {
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-top: 2px;
      }
    `;
    document.head.appendChild(style);
  }

  function getSavedThemeId() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && HARAYA_THEME_OPTIONS[saved]) return saved;
    } catch (e) {}
    return DEFAULT_THEME_ID;
  }

  function applyTheme(themeId) {
    injectThemeBaseStyles();
    const chosen = HARAYA_THEME_OPTIONS[themeId] || HARAYA_THEME_OPTIONS[DEFAULT_THEME_ID];
    const rootStyle = document.documentElement.style;

    Object.entries(chosen.tokens).forEach(([prop, val]) => {
      rootStyle.setProperty(prop, val);
    });

    if (document.body) {
      document.body.setAttribute('data-theme', chosen.id);
      document.body.setAttribute('data-theme-mode', chosen.mode);
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, chosen.id);
    } catch (e) {}

    window.dispatchEvent(
      new CustomEvent('harayaThemeChanged', { detail: { theme: chosen } })
    );
    return chosen;
  }

  function renderThemeSelectorHTML(currentThemeId) {
    const activeId = currentThemeId || getSavedThemeId();
    return `
      <div class="haraya-theme-grid" id="haraya-theme-options-grid">
        ${Object.values(HARAYA_THEME_OPTIONS)
          .map((t) => {
            const isSelected = t.id === activeId;
            const bgSwatch = t.tokens['--bg-dark'];
            const panelSwatch = t.tokens['--bg-panel'];
            const accentSwatch = t.tokens['--btn-brown'];
            return `
              <button
                type="button"
                class="haraya-theme-option-card ${isSelected ? 'active' : ''}"
                onclick="window.HARAYA_THEMES.setTheme('${t.id}')"
                aria-pressed="${isSelected}"
              >
                <div class="haraya-theme-swatch-row">
                  <span class="haraya-theme-dots">
                    <span class="haraya-theme-dot" style="background:${bgSwatch};"></span>
                    <span class="haraya-theme-dot" style="background:${panelSwatch};"></span>
                    <span class="haraya-theme-dot" style="background:${accentSwatch};"></span>
                  </span>
                  <span style="font-size:0.75rem; font-weight:700;">${isSelected ? 'Selected ✓' : 'Select'}</span>
                </div>
                <div class="haraya-theme-option-title">${t.label}</div>
                <div class="haraya-theme-option-sub">
                  ${t.id === 'warm-brown' ? 'Dark espresso library palette' : 'Warm cream surface with brown accents'}
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  window.HARAYA_THEMES = {
    options: HARAYA_THEME_OPTIONS,
    getTheme: getSavedThemeId,
    setTheme: function (themeId) {
      const applied = applyTheme(themeId);
      if (typeof window.renderSettingsSuite === 'function') {
        window.renderSettingsSuite(`Theme updated to ${applied.label}.`);
      }
      return applied;
    },
    renderSelectorHTML: renderThemeSelectorHTML,
    initTheme: function () {
      return applyTheme(getSavedThemeId());
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyTheme(getSavedThemeId()));
  } else {
    applyTheme(getSavedThemeId());
  }
})();