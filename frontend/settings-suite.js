// frontend/settings-suite.js
// Global Theme Engine + Nested Collapsible Settings Suite:
// - Theme 1: "Warm Brown (Default)" — Semi-glass frosted warm brown across cards, modals, and drawers.
// - Theme 2: "Pure Hard Brown" — Solid espresso-brown cards (#1a0f0a), bronze borders (#8c6239),
//   dark recessed inputs (#120a06), and roasted brown buttons (#5c3d28).
// - Theme 3: "Black Brown" — Frosted black-and-dark-brown glass with dark brown borders (#3a2518) that turn white (#ffffff) on hover.
// - Strips unwanted border lines/underlines on text elements across views.

(function () {
  let openSettingsSection = null; // null | 'ACCOUNT' | 'DISPLAY' | 'NOTIFICATIONS' | 'PRIVACY' | 'SUPPORT'
  let openSubSection = null; // null | 'PROFILE' | 'GUARDIAN' | 'SESSION' | 'DELETE_ACCOUNT' | 'THEME' | 'READER' | 'ACTIVITY_LOG'
  let openGuardianItem = null; // null | 'UNLOCK_LOCK' | 'CHANGE_PIN' | 'DEACTIVATE'
  let showActivateMinorForm = false;
  let pendingAvatarSelection = null;
  let isSubmittedReportsModalOpen = false;

  const GLOBAL_THEME_FALLBACK_KEY = 'haraya_global_theme_v1';
  const VALID_THEMES = ['warm-brown', 'pure-hard-brown', 'black-glass'];
  const FIXED_READER_FONT = 'Montserrat, sans-serif';

  const DEFAULT_PREFS = {
    theme: 'warm-brown', // 'warm-brown' | 'pure-hard-brown' | 'black-glass'
    readerFont: FIXED_READER_FONT,
    readerSize: '16px',
    readerLineHeight: '1.65',
    readerWidth: '720px',
    notifPopout: true,
    notifyExpiring24h: true,
    notifyNewSubmissions: true,
    notifySubmissionStatus: true,
    saveLocalHistory: true
  };

  function getCurrentUserKey() {
    return String(sessionStorage.getItem('loggedInUser') || 'guest')
      .replace(/^@+/, '')
      .trim()
      .toLowerCase();
  }

  function getPrefsStorageKey() {
    return `haraya_settings_prefs_${getCurrentUserKey()}`;
  }

  function getActivityLogKey() {
    return `haraya_activity_log_${getCurrentUserKey()}`;
  }

  function escapeSetHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeSetAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatActivityDateTime(ts) {
    const d = new Date(ts || Date.now());
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  function isEssentialActivity(actionTitle) {
    return Boolean(String(actionTitle || '').trim());
  }

  function recordEssentialActivity(actionTitle, detailText = '') {
    const cleanAction = String(actionTitle || '').trim();
    if (!cleanAction) return;
    const key = getActivityLogKey();
    let logs = [];
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        logs = parsed.filter((item) => item && String(item.action || '').trim());
      }
    } catch (e) {}
    logs.unshift({
      id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      action: cleanAction,
      detail: String(detailText || ''),
      timestamp: Date.now()
    });
    try {
      localStorage.setItem(key, JSON.stringify(logs.slice(0, 250)));
    } catch (e) {}
  }

  window.recordHarayaEssentialActivity = recordEssentialActivity;

  function getUserActivityLogs() {
    const key = getActivityLogKey();
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && String(item.action || '').trim())
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      }
    } catch (e) {}
    return [];
  }

  function findStoredAccountMatch() {
    const username = (sessionStorage.getItem('loggedInUser') || '').trim();
    const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
    const normUser = username.replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
    const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
    let localReg = [];
    let localProf = [];
    try {
      localReg = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
    } catch (e) {}
    try {
      localProf = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
    } catch (e) {}
    return [...localProf, ...localReg, ...storeUsers].find((u) => {
      if (!u) return false;
      const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
      const uClean = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      return (currentCustId && uId === currentCustId) || (normUser && uClean === normUser);
    });
  }

  function getStoredPasswordForCurrentUser() {
    const rec = typeof getCurrentUserRecord === 'function' ? getCurrentUserRecord() : null;
    if (rec && rec.password) {
      return String(rec.password);
    }
    const match = findStoredAccountMatch();
    if (match && match.password) {
      return String(match.password);
    }
    const sessionPw =
      sessionStorage.getItem('loggedInPassword') ||
      sessionStorage.getItem('haraya_session_pw') ||
      '';
    return sessionPw ? String(sessionPw) : '';
  }

  function verifyCurrentAccountPassword(enteredPassword, customEmptyMsg = '') {
    const pw = String(enteredPassword || '');
    if (!pw.trim()) {
      return {
        ok: false,
        message: customEmptyMsg || 'Please enter your current account password.'
      };
    }
    const storedPassword = getStoredPasswordForCurrentUser();
    if (storedPassword && pw !== storedPassword) {
      return { ok: false, message: 'Incorrect current password.' };
    }
    return { ok: true };
  }

  function getStoredGuardianPin() {
    const rec = typeof getCurrentUserRecord === 'function' ? getCurrentUserRecord() : null;
    const match = findStoredAccountMatch();
    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    return String(
      (rec && rec.guardianPin) ||
        (match && match.guardianPin) ||
        localStorage.getItem(`haraya_guardian_pin_${cleanUser}`) ||
        localStorage.getItem(`haraya_guardian_pin_${rawUser}`) ||
        ''
    ).trim();
  }

  function normalizeThemeId(raw) {
    return VALID_THEMES.includes(raw) ? raw : 'warm-brown';
  }

  window.getUserSettingsPrefs = function () {
    try {
      const raw = localStorage.getItem(getPrefsStorageKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        const validTheme = normalizeThemeId(parsed.theme);
        return { ...DEFAULT_PREFS, ...parsed, theme: validTheme, readerFont: FIXED_READER_FONT };
      }
      const globalFallback = localStorage.getItem(GLOBAL_THEME_FALLBACK_KEY);
      if (VALID_THEMES.includes(globalFallback)) {
        return { ...DEFAULT_PREFS, theme: globalFallback };
      }
    } catch (e) {}
    return { ...DEFAULT_PREFS };
  };

  function saveUserSettingsPrefs(nextPrefs) {
    const merged = { ...window.getUserSettingsPrefs(), ...nextPrefs, readerFont: FIXED_READER_FONT };
    try {
      localStorage.setItem(getPrefsStorageKey(), JSON.stringify(merged));
      localStorage.setItem(GLOBAL_THEME_FALLBACK_KEY, merged.theme);
    } catch (e) {}
    applyDisplayAndThemePrefs(merged);
    return merged;
  }

  window.openSubmittedReportsModal = function () {
    isSubmittedReportsModalOpen = true;
    const modal = document.getElementById('settings-submitted-reports-modal');
    if (modal) modal.classList.add('open');
  };

  window.closeSubmittedReportsModal = function () {
    isSubmittedReportsModalOpen = false;
    const modal = document.getElementById('settings-submitted-reports-modal');
    if (modal) modal.classList.remove('open');
  };

  /* ================= GLOBAL STYLES: THEME 1, THEME 2 & THEME 3 (BLACK BROWN) ================= */
  function injectSettingsSuiteStyles() {
    if (document.getElementById('haraya-settings-suite-styles')) return;
    const style = document.createElement('style');
    style.id = 'haraya-settings-suite-styles';
    style.textContent = `
      /* Remove unwanted border lines / box outlines / underlines from text elements */
      body h1, body h2, body h3, body h4, body h5, body h6,
      body p, body span, body label, body strong, body em, body small, body b, body i,
      #dynamic-content .section-header-row,
      #dynamic-content .section-title-group,
      #dynamic-content .section-heading,
      #dynamic-content .section-subtitle,
      #dynamic-content [class*="portal-header"],
      #dynamic-content [class*="page-header"],
      #dynamic-content [class*="title-row"],
      #dynamic-content [class*="heading"],
      #dynamic-content [class*="subtitle"] {
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        text-decoration: none !important;
      }

      /* Restore explicit badge/pill/button/card styling where intentionally used */
      body .status-badge,
      body .shelf-badge,
      body .id-code-pill,
      body .tx-order-badge,
      body .tx-status-pill,
      body .my-incident-badge,
      body .settings-verified-tag,
      body .review-verified-pill,
      body .buyer-rule-pill,
      body .buyer-book-tag,
      body .buyer-active-filter-chip,
      body .rev-pill,
      body .fb-pill,
      body .inc-pill,
      body .sub-count-pill,
      body .cust-summary-pill,
      body .cust-status-pill,
      body .upload-system-tag,
      body .theme-preview-check {
        border: 1px solid var(--border-brown) !important;
      }

      /* 2-ROW STACKED INCIDENT REPORT LAYOUT + CLICKABLE REPORTS MODAL */
      .settings-incident-rows {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
        margin-top: 8px;
        width: 100%;
      }
      .settings-reports-trigger-box {
        cursor: pointer;
        transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .settings-reports-trigger-box:hover {
        transform: translateY(-2px);
        border-color: var(--accent-primary) !important;
      }
      .settings-reports-trigger-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
      }
      .settings-reports-cta {
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--accent-primary);
        text-decoration: underline !important;
        white-space: nowrap;
      }
      .settings-reports-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(5, 4, 4, 0.85);
        backdrop-filter: blur(4px);
        z-index: 2500;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .settings-reports-modal-overlay.open {
        display: flex;
      }
      .settings-reports-modal-card {
        width: 100%;
        max-width: 680px;
        max-height: 86vh;
        overflow-y: auto;
        background: rgba(22, 17, 13, 0.95);
        backdrop-filter: blur(12px);
        border: 1.5px solid var(--border-brown);
        border-radius: 12px;
        padding: 20px 24px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.9);
      }

      /* =====================================================================
         THEME 1: WARM BROWN (DEFAULT) — LIGHTER SEMI-GLASS & BLUR FOR SPEED
         ===================================================================== */
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .navbar,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-navbar,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .side-nav,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .side-nav-header,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-sidebar {
        background:
          linear-gradient(180deg, rgba(255, 246, 235, 0.14) 0%, rgba(255, 246, 235, 0.025) 45%, rgba(0, 0, 0, 0.18) 100%),
          rgba(16, 12, 9, 0.68) !important;
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        box-shadow: inset 0 1px 0 rgba(255, 246, 235, 0.24), inset 0 0 28px rgba(255, 245, 232, 0.04), 0 10px 32px rgba(0, 0, 0, 0.52);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .portal-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-card-ref,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .tx-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .portal-notif-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .header-dropdown,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .expandable-search-panel,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .wishlist-bottom-rent-bar,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .guardian-pin-panel,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .settings-accordion-item,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .settings-sub-item,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .settings-mini-item,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-panel,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .upload-system-panel,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-modal-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .ov-kpi-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .ov-subpanel,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .cust-modal-hero,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .cust-info-section,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .inc-modal-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .fb-breakdown-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .auth-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .login-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .signup-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) [class*="upload-panel"],
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) [class*="submission-card"],
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) [class*="submitted-card"],
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) [class*="preview-box"] {
        background:
          linear-gradient(145deg, rgba(255, 245, 232, 0.13) 0%, rgba(255, 245, 232, 0.025) 48%, rgba(0, 0, 0, 0.18) 100%),
          rgba(22, 17, 13, 0.64) !important;
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 232, 0.22), inset 0 0 28px rgba(255, 255, 255, 0.03), 0 12px 32px rgba(0, 0, 0, 0.48);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-split-dialog,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-split-left {
        background:
          linear-gradient(145deg, rgba(255, 245, 232, 0.12) 0%, rgba(255, 245, 232, 0.02) 50%, rgba(0, 0, 0, 0.2) 100%),
          rgba(16, 13, 10, 0.76) !important;
        backdrop-filter: blur(12px) saturate(140%);
        -webkit-backdrop-filter: blur(12px) saturate(140%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 232, 0.22), 0 25px 60px rgba(0, 0, 0, 0.85);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-split-right {
        background:
          radial-gradient(circle at center, rgba(64, 48, 35, 0.52) 0%, rgba(12, 10, 8, 0.78) 100%) !important;
        backdrop-filter: blur(10px) saturate(135%);
        -webkit-backdrop-filter: blur(10px) saturate(135%);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-detail-grid,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-detail-desc-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-general-rating-display,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .reviews-view-summary-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .review-form-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .review-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .checkout-item-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .checkout-section-box,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .checkout-schedule-card,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .checkout-Sticky-footer,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .final-receipt-ticket,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .my-incident-item {
        background:
          linear-gradient(145deg, rgba(255, 245, 232, 0.11) 0%, rgba(255, 245, 232, 0.02) 55%, rgba(0, 0, 0, 0.16) 100%),
          rgba(24, 19, 15, 0.64) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 232, 0.18);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .menu-toggle-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .search-toggle-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .icon-action-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .option-chip,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .scope-pill,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .scroll-arrow-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .wishlist-select-toggle-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .rental-tier-btn:not(.active),
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-reviews-icon-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-nav-arrow,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .book-split-close,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-btn:not(.primary),
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .dev-select,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .tbl-btn,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .order-portal-tab-btn:not(.active) {
        background:
          linear-gradient(180deg, rgba(255, 245, 232, 0.13) 0%, rgba(255, 245, 232, 0.02) 100%),
          rgba(26, 20, 16, 0.64) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 232, 0.2);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .menu-toggle-btn:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .search-toggle-btn:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .search-toggle-btn.active,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .icon-action-btn:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .option-chip:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .option-chip.active,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .scope-pill:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .scope-pill.active,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .scroll-arrow-btn:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .wishlist-select-toggle-btn:hover,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .wishlist-select-toggle-btn.active {
        background:
          linear-gradient(180deg, rgba(255, 245, 232, 0.22) 0%, rgba(255, 245, 232, 0.04) 100%),
          rgba(92, 64, 51, 0.8) !important;
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) input:not([type="checkbox"]):not([type="radio"]),
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) select,
      body:not(.theme-pure-hard-brown):not(.theme-black-glass) textarea {
        background: rgba(20, 16, 13, 0.62) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 232, 0.14);
      }

      body:not(.theme-pure-hard-brown):not(.theme-black-glass) .expandable-search-input {
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
      }

      /* =====================================================================
         THEME 2: PURE HARD BROWN — SOLID ESPRESSO CARDS & BRONZE BORDERS
         ===================================================================== */
      body.theme-pure-hard-brown {
        --bg-dark: #140b07;
        --bg-panel: #1a0f0a;
        --bg-input: #120a06;
        --text-cream: #f5efe6;
        --text-muted: #bfa892;
        --accent-primary: #f5efe6;
        --accent-glow: rgba(140, 98, 57, 0.35);
        --btn-brown: #5c3d28;
        --btn-brown-hover: #704b32;
        --border-brown: #8c6239;
      }

      body.theme-pure-hard-brown .navbar,
      body.theme-pure-hard-brown .dev-navbar,
      body.theme-pure-hard-brown .side-nav,
      body.theme-pure-hard-brown .side-nav-header,
      body.theme-pure-hard-brown .dev-sidebar {
        background: #170d08 !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-color: #8c6239 !important;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.85) !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .portal-box,
      body.theme-pure-hard-brown .book-card-ref,
      body.theme-pure-hard-brown .tx-card,
      body.theme-pure-hard-brown .portal-notif-card,
      body.theme-pure-hard-brown .header-dropdown,
      body.theme-pure-hard-brown .expandable-search-panel,
      body.theme-pure-hard-brown .wishlist-bottom-rent-bar,
      body.theme-pure-hard-brown .guardian-pin-panel,
      body.theme-pure-hard-brown .settings-accordion-item,
      body.theme-pure-hard-brown .settings-sub-item,
      body.theme-pure-hard-brown .settings-mini-item,
      body.theme-pure-hard-brown .dev-panel,
      body.theme-pure-hard-brown .upload-system-panel,
      body.theme-pure-hard-brown .dev-modal-card,
      body.theme-pure-hard-brown .ov-kpi-card,
      body.theme-pure-hard-brown .ov-subpanel,
      body.theme-pure-hard-brown .cust-modal-hero,
      body.theme-pure-hard-brown .cust-info-section,
      body.theme-pure-hard-brown .inc-modal-card,
      body.theme-pure-hard-brown .fb-breakdown-box,
      body.theme-pure-hard-brown .auth-card,
      body.theme-pure-hard-brown .login-card,
      body.theme-pure-hard-brown .signup-card,
      body.theme-pure-hard-brown [class*="upload-panel"],
      body.theme-pure-hard-brown [class*="submission-card"],
      body.theme-pure-hard-brown [class*="submitted-card"],
      body.theme-pure-hard-brown [class*="preview-box"] {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1.5px solid #8c6239 !important;
        border-radius: 8px !important;
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.82) !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .book-split-dialog,
      body.theme-pure-hard-brown .book-split-left {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-color: #8c6239 !important;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.92) !important;
      }

      body.theme-pure-hard-brown .book-split-right {
        background: #120a06 !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      body.theme-pure-hard-brown .book-detail-grid,
      body.theme-pure-hard-brown .book-detail-desc-box,
      body.theme-pure-hard-brown .book-general-rating-display,
      body.theme-pure-hard-brown .reviews-view-summary-box,
      body.theme-pure-hard-brown .review-form-box,
      body.theme-pure-hard-brown .review-card,
      body.theme-pure-hard-brown .checkout-item-card,
      body.theme-pure-hard-brown .checkout-section-box,
      body.theme-pure-hard-brown .checkout-schedule-card,
      body.theme-pure-hard-brown .checkout-Sticky-footer,
      body.theme-pure-hard-brown .final-receipt-ticket,
      body.theme-pure-hard-brown .my-incident-item,
      body.theme-pure-hard-brown .settings-readonly-box,
      body.theme-pure-hard-brown .settings-note-box,
      body.theme-pure-hard-brown .settings-checkbox-row,
      body.theme-pure-hard-brown .settings-activity-item,
      body.theme-pure-hard-brown .reader-preview-col {
        background: #21130c !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-color: #8c6239 !important;
        box-shadow: none !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .settings-accordion-header,
      body.theme-pure-hard-brown .settings-sub-header,
      body.theme-pure-hard-brown .settings-mini-header {
        background: #22140d !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .settings-accordion-item.open > .settings-accordion-header,
      body.theme-pure-hard-brown .settings-sub-item.open > .settings-sub-header,
      body.theme-pure-hard-brown .settings-mini-item.open > .settings-mini-header {
        background: #5c3d28 !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .settings-accordion-body,
      body.theme-pure-hard-brown .settings-sub-body,
      body.theme-pure-hard-brown .settings-mini-body {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      body.theme-pure-hard-brown .menu-toggle-btn,
      body.theme-pure-hard-brown .search-toggle-btn,
      body.theme-pure-hard-brown .icon-action-btn,
      body.theme-pure-hard-brown .option-chip,
      body.theme-pure-hard-brown .scope-pill,
      body.theme-pure-hard-brown .scroll-arrow-btn,
      body.theme-pure-hard-brown .wishlist-select-toggle-btn,
      body.theme-pure-hard-brown .rental-tier-btn:not(.active),
      body.theme-pure-hard-brown .book-reviews-icon-btn,
      body.theme-pure-hard-brown .book-nav-arrow,
      body.theme-pure-hard-brown .book-split-close,
      body.theme-pure-hard-brown .dev-btn:not(.primary),
      body.theme-pure-hard-brown .dev-select,
      body.theme-pure-hard-brown .tbl-btn,
      body.theme-pure-hard-brown .order-portal-tab-btn:not(.active) {
        background: #1c100a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1.5px solid #8c6239 !important;
        box-shadow: none !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown .menu-toggle-btn:hover,
      body.theme-pure-hard-brown .search-toggle-btn:hover,
      body.theme-pure-hard-brown .search-toggle-btn.active,
      body.theme-pure-hard-brown .icon-action-btn:hover,
      body.theme-pure-hard-brown .option-chip:hover,
      body.theme-pure-hard-brown .option-chip.active,
      body.theme-pure-hard-brown .scope-pill:hover,
      body.theme-pure-hard-brown .scope-pill.active,
      body.theme-pure-hard-brown .scroll-arrow-btn:hover,
      body.theme-pure-hard-brown .wishlist-select-toggle-btn:hover,
      body.theme-pure-hard-brown .wishlist-select-toggle-btn.active,
      body.theme-pure-hard-brown .form-btn,
      body.theme-pure-hard-brown .card-action-btn,
      body.theme-pure-hard-brown .side-nav-item.active,
      body.theme-pure-hard-brown .dev-nav-item.active,
      body.theme-pure-hard-brown .dev-btn.primary,
      body.theme-pure-hard-brown .rental-tier-btn.active,
      body.theme-pure-hard-brown .order-portal-tab-btn.active {
        background: #5c3d28 !important;
        border: 1.5px solid #8c6239 !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown input:not([type="checkbox"]):not([type="radio"]),
      body.theme-pure-hard-brown select,
      body.theme-pure-hard-brown textarea {
        background: #120a06 !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1.5px solid #8c6239 !important;
        border-radius: 6px !important;
        box-shadow: none !important;
        color: #f5efe6 !important;
      }

      body.theme-pure-hard-brown input::placeholder,
      body.theme-pure-hard-brown textarea::placeholder {
        color: #8f7761 !important;
      }

      body.theme-pure-hard-brown .expandable-search-input {
        background: transparent !important;
        border: none !important;
      }

      /* =====================================================================
         THEME 3: BLACK BROWN — LIGHTER FROSTED BLACK + DARK BROWN GLASS,
         DARK BROWN BORDER (#3a2518) -> WHITE (#ffffff) ON HOVER
         ===================================================================== */
      body.theme-black-glass {
        --bg-dark: #090706;
        --bg-panel: rgba(14, 10, 8, 0.64);
        --bg-input: rgba(16, 11, 9, 0.66);
        --text-cream: #f7f4f0;
        --text-muted: #b8a696;
        --accent-primary: #ffffff;
        --accent-glow: rgba(255, 255, 255, 0.24);
        --btn-brown: rgba(28, 18, 12, 0.8);
        --btn-brown-hover: rgba(46, 30, 20, 0.9);
        --border-brown: #3a2518;
      }

      body.theme-black-glass .navbar,
      body.theme-black-glass .dev-navbar,
      body.theme-black-glass .side-nav,
      body.theme-black-glass .side-nav-header,
      body.theme-black-glass .dev-sidebar {
        background:
          linear-gradient(180deg, rgba(255, 245, 235, 0.08) 0%, rgba(36, 22, 14, 0.35) 50%, rgba(0, 0, 0, 0.28) 100%),
          rgba(10, 8, 7, 0.68) !important;
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        border-color: #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.14), 0 10px 30px rgba(0, 0, 0, 0.68) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }

      body.theme-black-glass .navbar:hover,
      body.theme-black-glass .dev-navbar:hover,
      body.theme-black-glass .side-nav:hover,
      body.theme-black-glass .side-nav-header:hover,
      body.theme-black-glass .dev-sidebar:hover {
        border-color: #ffffff !important;
      }

      body.theme-black-glass .portal-box,
      body.theme-black-glass .book-card-ref,
      body.theme-black-glass .tx-card,
      body.theme-black-glass .portal-notif-card,
      body.theme-black-glass .header-dropdown,
      body.theme-black-glass .expandable-search-panel,
      body.theme-black-glass .wishlist-bottom-rent-bar,
      body.theme-black-glass .guardian-pin-panel,
      body.theme-black-glass .settings-accordion-item,
      body.theme-black-glass .settings-sub-item,
      body.theme-black-glass .settings-mini-item,
      body.theme-black-glass .dev-panel,
      body.theme-black-glass .upload-system-panel,
      body.theme-black-glass .dev-modal-card,
      body.theme-black-glass .ov-kpi-card,
      body.theme-black-glass .ov-subpanel,
      body.theme-black-glass .cust-modal-hero,
      body.theme-black-glass .cust-info-section,
      body.theme-black-glass .inc-modal-card,
      body.theme-black-glass .fb-breakdown-box,
      body.theme-black-glass .auth-card,
      body.theme-black-glass .login-card,
      body.theme-black-glass .signup-card,
      body.theme-black-glass [class*="upload-panel"],
      body.theme-black-glass [class*="submission-card"],
      body.theme-black-glass [class*="submitted-card"],
      body.theme-black-glass [class*="preview-box"] {
        background:
          linear-gradient(145deg, rgba(255, 245, 235, 0.08) 0%, rgba(36, 22, 14, 0.34) 50%, rgba(0, 0, 0, 0.26) 100%),
          rgba(13, 9, 7, 0.64) !important;
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        border: 1.5px solid #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.14), inset 0 0 24px rgba(58, 37, 24, 0.18), 0 12px 32px rgba(0, 0, 0, 0.62) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
      }

      body.theme-black-glass .portal-box:hover,
      body.theme-black-glass .book-card-ref:hover,
      body.theme-black-glass .tx-card:hover,
      body.theme-black-glass .portal-notif-card:hover,
      body.theme-black-glass .settings-accordion-item:hover,
      body.theme-black-glass .settings-sub-item:hover,
      body.theme-black-glass .settings-mini-item:hover,
      body.theme-black-glass .dev-panel:hover,
      body.theme-black-glass .upload-system-panel:hover,
      body.theme-black-glass .ov-kpi-card:hover,
      body.theme-black-glass .ov-subpanel:hover {
        border-color: #ffffff !important;
      }

      body.theme-black-glass .book-split-dialog,
      body.theme-black-glass .book-split-left {
        background:
          linear-gradient(145deg, rgba(255, 245, 235, 0.08) 0%, rgba(36, 22, 14, 0.34) 50%, rgba(0, 0, 0, 0.26) 100%),
          rgba(11, 8, 7, 0.74) !important;
        backdrop-filter: blur(12px) saturate(140%);
        -webkit-backdrop-filter: blur(12px) saturate(140%);
        border-color: #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.14), 0 25px 60px rgba(0, 0, 0, 0.9) !important;
      }

      body.theme-black-glass .book-split-right {
        background:
          radial-gradient(circle at center, rgba(36, 22, 14, 0.56) 0%, rgba(8, 7, 6, 0.8) 100%) !important;
        backdrop-filter: blur(10px) saturate(135%);
        -webkit-backdrop-filter: blur(10px) saturate(135%);
      }

      body.theme-black-glass .book-detail-grid,
      body.theme-black-glass .book-detail-desc-box,
      body.theme-black-glass .book-general-rating-display,
      body.theme-black-glass .reviews-view-summary-box,
      body.theme-black-glass .review-form-box,
      body.theme-black-glass .review-card,
      body.theme-black-glass .checkout-item-card,
      body.theme-black-glass .checkout-section-box,
      body.theme-black-glass .checkout-schedule-card,
      body.theme-black-glass .checkout-Sticky-footer,
      body.theme-black-glass .final-receipt-ticket,
      body.theme-black-glass .my-incident-item,
      body.theme-black-glass .settings-readonly-box,
      body.theme-black-glass .settings-note-box,
      body.theme-black-glass .settings-checkbox-row,
      body.theme-black-glass .settings-activity-item,
      body.theme-black-glass .reader-preview-col {
        background:
          linear-gradient(145deg, rgba(255, 245, 235, 0.07) 0%, rgba(36, 22, 14, 0.32) 55%, rgba(0, 0, 0, 0.22) 100%),
          rgba(15, 11, 9, 0.64) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        border: 1px solid #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.12) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease;
      }

      body.theme-black-glass .review-card:hover,
      body.theme-black-glass .settings-checkbox-row:hover,
      body.theme-black-glass .settings-activity-item:hover,
      body.theme-black-glass .my-incident-item:hover {
        border-color: #ffffff !important;
      }

      body.theme-black-glass .settings-accordion-header,
      body.theme-black-glass .settings-sub-header,
      body.theme-black-glass .settings-mini-header {
        background:
          linear-gradient(180deg, rgba(255, 245, 235, 0.08) 0%, rgba(36, 22, 14, 0.34) 100%),
          rgba(16, 11, 9, 0.7) !important;
        backdrop-filter: blur(10px) saturate(135%);
        -webkit-backdrop-filter: blur(10px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.12) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease, background 0.2s ease;
      }

      body.theme-black-glass .settings-accordion-header:hover,
      body.theme-black-glass .settings-sub-header:hover,
      body.theme-black-glass .settings-mini-header:hover {
        border-color: #ffffff !important;
      }

      body.theme-black-glass .settings-accordion-item.open > .settings-accordion-header,
      body.theme-black-glass .settings-sub-item.open > .settings-sub-header,
      body.theme-black-glass .settings-mini-item.open > .settings-mini-header {
        background: rgba(34, 21, 13, 0.84) !important;
        color: #ffffff !important;
      }

      body.theme-black-glass .settings-accordion-body,
      body.theme-black-glass .settings-sub-body,
      body.theme-black-glass .settings-mini-body {
        background: rgba(12, 9, 7, 0.58) !important;
        backdrop-filter: blur(10px) saturate(135%);
        -webkit-backdrop-filter: blur(10px) saturate(135%);
      }

      body.theme-black-glass .menu-toggle-btn,
      body.theme-black-glass .search-toggle-btn,
      body.theme-black-glass .icon-action-btn,
      body.theme-black-glass .option-chip,
      body.theme-black-glass .scope-pill,
      body.theme-black-glass .scroll-arrow-btn,
      body.theme-black-glass .wishlist-select-toggle-btn,
      body.theme-black-glass .rental-tier-btn:not(.active),
      body.theme-black-glass .book-reviews-icon-btn,
      body.theme-black-glass .book-nav-arrow,
      body.theme-black-glass .book-split-close,
      body.theme-black-glass .dev-btn:not(.primary),
      body.theme-black-glass .dev-select,
      body.theme-black-glass .tbl-btn,
      body.theme-black-glass .order-portal-tab-btn:not(.active),
      body.theme-black-glass .form-btn,
      body.theme-black-glass .card-action-btn,
      body.theme-black-glass .dev-btn.primary,
      body.theme-black-glass .rental-tier-btn.active,
      body.theme-black-glass .order-portal-tab-btn.active {
        background:
          linear-gradient(180deg, rgba(255, 245, 235, 0.09) 0%, rgba(36, 22, 14, 0.34) 100%),
          rgba(16, 11, 9, 0.68) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        border: 1.5px solid #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.12) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease;
      }

      body.theme-black-glass .menu-toggle-btn:hover,
      body.theme-black-glass .search-toggle-btn:hover,
      body.theme-black-glass .search-toggle-btn.active,
      body.theme-black-glass .icon-action-btn:hover,
      body.theme-black-glass .option-chip:hover,
      body.theme-black-glass .option-chip.active,
      body.theme-black-glass .scope-pill:hover,
      body.theme-black-glass .scope-pill.active,
      body.theme-black-glass .scroll-arrow-btn:hover,
      body.theme-black-glass .wishlist-select-toggle-btn:hover,
      body.theme-black-glass .wishlist-select-toggle-btn.active,
      body.theme-black-glass .rental-tier-btn:hover,
      body.theme-black-glass .book-reviews-icon-btn:hover,
      body.theme-black-glass .book-nav-arrow:hover,
      body.theme-black-glass .book-split-close:hover,
      body.theme-black-glass .dev-btn:hover,
      body.theme-black-glass .dev-select:hover,
      body.theme-black-glass .tbl-btn:hover,
      body.theme-black-glass .order-portal-tab-btn:hover,
      body.theme-black-glass .form-btn:hover,
      body.theme-black-glass .card-action-btn:hover {
        border-color: #ffffff !important;
        color: #ffffff !important;
      }

      body.theme-black-glass input:not([type="checkbox"]):not([type="radio"]),
      body.theme-black-glass select,
      body.theme-black-glass textarea {
        background: rgba(15, 11, 9, 0.66) !important;
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        border: 1.5px solid #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.1) !important;
        color: #f7f4f0 !important;
        transition: border-color 0.2s ease;
      }

      body.theme-black-glass input:not([type="checkbox"]):not([type="radio"]):hover,
      body.theme-black-glass input:not([type="checkbox"]):not([type="radio"]):focus,
      body.theme-black-glass select:hover,
      body.theme-black-glass select:focus,
      body.theme-black-glass textarea:hover,
      body.theme-black-glass textarea:focus {
        border-color: #ffffff !important;
      }

      body.theme-black-glass .expandable-search-input {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }

      /* =====================================================================
         VISUAL THEME PREVIEW CARDS (THEMES 1, 2 & 3: BLACK BROWN)
         ===================================================================== */
      .theme-cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 14px;
        margin-top: 8px;
      }
      .theme-preview-card {
        position: relative;
        border: 1.5px solid var(--border-brown);
        border-radius: 12px;
        overflow: hidden;
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.025) 50%, rgba(0, 0, 0, 0.16) 100%),
          rgba(22, 17, 13, 0.64);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), inset 0 0 24px rgba(255, 255, 255, 0.04), 0 12px 28px rgba(0, 0, 0, 0.45);
        cursor: pointer;
        padding: 0;
        text-align: left;
        transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
        font-family: 'Montserrat', sans-serif;
      }
      .theme-preview-card.card-hard-brown {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1.5px solid #8c6239 !important;
        border-radius: 8px !important;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.78) !important;
      }
      .theme-preview-card.card-black-brown {
        background:
          linear-gradient(145deg, rgba(255, 245, 235, 0.09) 0%, rgba(36, 22, 14, 0.36) 50%, rgba(0, 0, 0, 0.26) 100%),
          rgba(13, 9, 7, 0.66) !important;
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        border: 1.5px solid #3a2518 !important;
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.14), 0 12px 28px rgba(0, 0, 0, 0.58) !important;
      }
      .theme-preview-card:hover {
        transform: translateY(-2px);
        border-color: var(--accent-primary);
      }
      .theme-preview-card.card-black-brown:hover {
        border-color: #ffffff !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 14px 30px rgba(0, 0, 0, 0.68) !important;
      }
      .theme-preview-card.active {
        border-color: var(--accent-primary);
        box-shadow: 0 0 0 2px var(--accent-glow), 0 12px 26px rgba(0, 0, 0, 0.55);
      }
      .theme-preview-card.card-black-brown.active {
        border-color: #ffffff !important;
      }
      .theme-mini-canvas {
        position: relative;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 7px;
        border-bottom: 1.5px solid #8c6239;
      }
      .theme-mini-canvas.warm-brown::before,
      .theme-mini-canvas.black-brown::before {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(120deg, rgba(255, 245, 235, 0.18) 0%, rgba(36, 22, 14, 0.14) 48%, transparent 100%);
        pointer-events: none;
      }
      .theme-mini-canvas.warm-brown {
        background:
          linear-gradient(135deg, rgba(255, 245, 232, 0.14) 0%, rgba(44, 31, 23, 0.56) 100%),
          rgba(18, 14, 11, 0.68);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
      }
      .theme-mini-canvas.pure-hard-brown {
        background: #140b07;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }
      .theme-mini-canvas.black-brown {
        background:
          linear-gradient(135deg, rgba(255, 245, 235, 0.09) 0%, rgba(36, 22, 14, 0.52) 100%),
          rgba(11, 8, 7, 0.7);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        border-bottom: 1.5px solid #3a2518;
      }
      .theme-preview-card.card-black-brown:hover .theme-mini-canvas.black-brown {
        border-bottom-color: #ffffff;
      }
      .theme-mini-topbar {
        position: relative;
        z-index: 1;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 5px 8px;
        border-radius: 5px;
        font-size: 0.66rem;
        font-weight: 700;
      }
      .theme-mini-canvas.warm-brown .theme-mini-topbar {
        background: rgba(18, 14, 11, 0.68);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 246, 235, 0.22);
        color: #f5f2eb;
        border: 1px solid rgba(140, 98, 57, 0.52);
      }
      .theme-mini-canvas.pure-hard-brown .theme-mini-topbar {
        background: #1a0f0a;
        color: #f5efe6;
        border: 1.5px solid #8c6239;
      }
      .theme-mini-canvas.black-brown .theme-mini-topbar {
        background: rgba(15, 11, 9, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.12);
        color: #f7f4f0;
        border: 1.5px solid #3a2518;
      }
      .theme-preview-card.card-black-brown:hover .theme-mini-topbar {
        border-color: #ffffff;
      }
      .theme-mini-dots {
        display: inline-flex;
        gap: 4px;
      }
      .theme-mini-dots span {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #8c6239;
      }
      .theme-mini-canvas.black-brown .theme-mini-dots span {
        background: #3a2518;
      }
      .theme-preview-card.card-black-brown:hover .theme-mini-dots span {
        background: #ffffff;
      }
      .theme-mini-body {
        position: relative;
        z-index: 1;
        display: grid;
        grid-template-columns: 56px 1fr;
        gap: 7px;
      }
      .theme-mini-side,
      .theme-mini-main {
        border-radius: 5px;
        padding: 7px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .theme-mini-canvas.warm-brown .theme-mini-side,
      .theme-mini-canvas.warm-brown .theme-mini-main {
        background: rgba(22, 17, 13, 0.64);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 246, 235, 0.16);
        border: 1px solid rgba(140, 98, 57, 0.44);
      }
      .theme-mini-canvas.pure-hard-brown .theme-mini-side,
      .theme-mini-canvas.pure-hard-brown .theme-mini-main {
        background: #120a06;
        border: 1.5px solid #8c6239;
      }
      .theme-mini-canvas.black-brown .theme-mini-side,
      .theme-mini-canvas.black-brown .theme-mini-main {
        background: rgba(17, 12, 9, 0.68);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 245, 235, 0.09);
        border: 1.5px solid #3a2518;
      }
      .theme-preview-card.card-black-brown:hover .theme-mini-side,
      .theme-preview-card.card-black-brown:hover .theme-mini-main {
        border-color: #ffffff;
      }
      .theme-mini-bar {
        height: 6px;
        border-radius: 3px;
        background: #5c3d28;
      }
      .theme-mini-canvas.black-brown .theme-mini-bar {
        background: #3a2518;
      }
      .theme-preview-card.card-black-brown:hover .theme-mini-bar {
        background: rgba(255, 255, 255, 0.55);
      }
      .theme-mini-bar.short {
        width: 68%;
      }
      .theme-preview-footer {
        position: relative;
        z-index: 1;
        padding: 11px 13px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        background:
          linear-gradient(180deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.02) 100%),
          rgba(20, 16, 13, 0.68);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
        color: #f5f2eb;
      }
      .theme-preview-card.card-hard-brown .theme-preview-footer {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
        color: #f5efe6 !important;
      }
      .theme-preview-card.card-black-brown .theme-preview-footer {
        background:
          linear-gradient(180deg, rgba(255, 245, 235, 0.08) 0%, rgba(36, 22, 14, 0.34) 100%),
          rgba(14, 10, 8, 0.72) !important;
        color: #f7f4f0 !important;
      }
      .theme-preview-title {
        font-size: 0.86rem;
        font-weight: 700;
      }
      .theme-preview-check {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.72rem;
        font-weight: 700;
        flex-shrink: 0;
        border: 1px solid #8c6239;
        color: var(--text-muted);
        background: transparent;
      }
      .theme-preview-card.card-black-brown .theme-preview-check {
        border-color: #3a2518 !important;
        color: #b8a696;
      }
      .theme-preview-card.card-black-brown:hover .theme-preview-check {
        border-color: #ffffff !important;
        color: #ffffff;
      }
      .theme-preview-card.active .theme-preview-check {
        background: #5c3d28;
        border-color: #8c6239;
        color: #f5efe6;
      }
      .theme-preview-card.card-black-brown.active .theme-preview-check {
        background: rgba(255, 255, 255, 0.16);
        border-color: #ffffff !important;
        color: #ffffff;
      }

      /* TOP-LEVEL COLLAPSIBLE ACCORDION */
      .settings-accordion-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 16px;
      }
      .settings-accordion-item {
        border: 1px solid var(--border-brown);
        border-radius: 12px;
        background: rgba(18, 15, 12, 0.64);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        overflow: hidden;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .settings-accordion-item.open {
        border-color: var(--accent-primary);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 12px 30px rgba(0, 0, 0, 0.65);
      }
      .settings-accordion-header {
        width: 100%;
        background:
          linear-gradient(180deg, rgba(255, 255, 255, 0.11) 0%, rgba(255, 255, 255, 0.02) 100%),
          rgba(24, 19, 15, 0.68);
        backdrop-filter: blur(10px) saturate(135%);
        -webkit-backdrop-filter: blur(10px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
        border: none;
        padding: 16px 22px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        font-family: 'Montserrat', sans-serif;
        color: var(--text-cream);
        font-size: 1rem;
        font-weight: 700;
        text-align: left;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .settings-accordion-header:hover {
        background: rgba(45, 34, 26, 0.74);
        color: var(--accent-primary);
      }
      .settings-accordion-item.open > .settings-accordion-header {
        background: var(--btn-brown);
        color: var(--accent-primary);
        border-bottom: 1px solid rgba(140, 98, 57, 0.45);
      }
      .settings-accordion-chevron {
        font-size: 0.85rem;
        transition: transform 0.22s ease;
        color: var(--text-muted);
      }
      .settings-accordion-item.open > .settings-accordion-header .settings-accordion-chevron,
      .settings-sub-item.open > .settings-sub-header .settings-accordion-chevron,
      .settings-mini-item.open > .settings-mini-header .settings-accordion-chevron {
        transform: rotate(180deg);
        color: var(--accent-primary);
      }
      .settings-accordion-body {
        padding: 16px 20px;
      }

      /* LEVEL 2: INNER SUB-SECTION COLLAPSIBLE CARDS */
      .settings-stack {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .settings-sub-item {
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-radius: 10px;
        background: rgba(20, 16, 13, 0.64);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        overflow: hidden;
        transition: border-color 0.2s ease;
      }
      .settings-sub-item.open {
        border-color: var(--accent-primary);
      }
      .settings-sub-header {
        width: 100%;
        background:
          linear-gradient(180deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0.02) 100%),
          rgba(28, 22, 17, 0.68);
        backdrop-filter: blur(8px) saturate(135%);
        -webkit-backdrop-filter: blur(8px) saturate(135%);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
        border: none;
        padding: 13px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        font-family: 'Montserrat', sans-serif;
        color: var(--text-cream);
        font-size: 0.92rem;
        font-weight: 700;
        text-align: left;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .settings-sub-header:hover {
        background: rgba(48, 36, 27, 0.74);
        color: var(--accent-primary);
      }
      .settings-sub-item.open > .settings-sub-header {
        background: rgba(66, 48, 36, 0.78);
        color: var(--accent-primary);
        border-bottom: 1px solid rgba(140, 98, 57, 0.4);
      }
      .settings-sub-body {
        padding: 18px 20px;
      }

      /* LEVEL 3: GUARDIAN INNER SUB-SECTIONS */
      .settings-mini-stack {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .settings-mini-item {
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 8px;
        background: rgba(16, 13, 10, 0.62);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        overflow: hidden;
      }
      .settings-mini-item.open {
        border-color: var(--accent-primary);
      }
      .settings-mini-header {
        width: 100%;
        background: rgba(30, 23, 18, 0.68);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        border: none;
        padding: 11px 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        font-family: 'Montserrat', sans-serif;
        color: var(--text-cream);
        font-size: 0.85rem;
        font-weight: 700;
        text-align: left;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .settings-mini-header:hover {
        background: rgba(52, 39, 29, 0.74);
        color: var(--accent-primary);
      }
      .settings-mini-item.open > .settings-mini-header {
        background: rgba(74, 53, 39, 0.78);
        color: var(--accent-primary);
        border-bottom: 1px solid rgba(140, 98, 57, 0.35);
      }
      .settings-mini-body {
        padding: 14px 16px;
      }

      .settings-card-sub {
        color: var(--text-muted);
        font-size: 0.8rem;
        line-height: 1.5;
        margin-bottom: 14px;
      }
      .settings-note-box {
        background: rgba(30, 23, 17, 0.64);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-left: 3px solid var(--accent-primary);
        border-radius: 8px;
        padding: 12px 14px;
        font-size: 0.82rem;
        color: var(--text-cream);
        line-height: 1.55;
        margin-bottom: 14px;
      }
      .settings-readonly-box {
        width: 100%;
        padding: 10px 12px;
        background: rgba(20, 16, 13, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 8px;
        color: var(--text-cream);
        font-size: 0.86rem;
        font-weight: 600;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .settings-verified-tag {
        font-size: 0.68rem;
        font-weight: 700;
        color: var(--status-ok);
        background: rgba(75, 181, 67, 0.14);
        border: 1px solid var(--status-ok);
        padding: 2px 8px;
        border-radius: 4px;
        text-transform: uppercase;
        letter-spacing: 0.4px;
      }
      .settings-checkbox-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
        padding: 11px 14px;
        background: rgba(24, 19, 15, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(140, 98, 57, 0.4);
        border-radius: 10px;
        margin-bottom: 10px;
        cursor: pointer;
      }
      .settings-checkbox-row strong {
        display: block;
        font-size: 0.86rem;
        color: var(--text-cream);
      }
      .settings-checkbox-row span {
        font-size: 0.76rem;
        color: var(--text-muted);
      }
      .settings-switch {
        width: 19px;
        height: 19px;
        accent-color: var(--accent-primary);
        cursor: pointer;
        flex-shrink: 0;
      }

      /* ACTIVITY LOG WITH DATE & TIME */
      .settings-activity-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 320px;
        overflow-y: auto;
      }
      .settings-activity-item {
        background: rgba(24, 19, 15, 0.64);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(140, 98, 57, 0.4);
        border-radius: 8px;
        padding: 10px 14px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        flex-wrap: wrap;
      }
      .settings-activity-action {
        font-size: 0.84rem;
        font-weight: 700;
        color: var(--text-cream);
      }
      .settings-activity-detail {
        font-size: 0.76rem;
        color: var(--text-muted);
        margin-top: 2px;
      }
      .settings-activity-time {
        font-family: monospace;
        font-size: 0.74rem;
        color: var(--accent-primary);
        white-space: nowrap;
      }

      /* SPLIT AVATAR PICKER: LARGE PROFILE LEFT | SELECTION RIGHT */
      .profile-avatar-split {
        display: grid;
        grid-template-columns: 165px 1fr;
        gap: 20px;
        align-items: center;
        margin-top: 8px;
      }
      @media (max-width: 680px) {
        .profile-avatar-split {
          grid-template-columns: 1fr;
        }
      }
      .profile-large-left {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .settings-profile-circle-lg {
        width: 128px;
        height: 128px;
        border-radius: 50%;
        border: 2px solid var(--accent-primary);
        background: rgba(30, 24, 19, 0.66);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        overflow: hidden;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 16px var(--accent-glow);
      }
      .settings-profile-circle-lg img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .profile-circle-caption {
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.6px;
      }
      .avatar-picker-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }
      .avatar-square-option {
        width: 58px;
        height: 58px;
        border-radius: 10px;
        border: 2px solid var(--border-brown);
        background: rgba(30, 24, 19, 0.66);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        overflow: hidden;
        cursor: pointer;
        padding: 0;
        transition: all 0.2s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .avatar-square-option img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .avatar-square-option.selected,
      .avatar-square-option:hover {
        border-color: var(--accent-primary);
        box-shadow: 0 0 10px var(--accent-glow);
        transform: scale(1.06);
      }
      .avatar-circle-upload-btn {
        width: 58px;
        height: 58px;
        border-radius: 50%;
        border: 2px dashed var(--accent-primary);
        background: rgba(30, 24, 19, 0.66);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: var(--accent-primary);
        font-size: 1.6rem;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      .avatar-circle-upload-btn:hover {
        background: var(--btn-brown);
        box-shadow: 0 0 10px var(--accent-glow);
        transform: scale(1.06);
      }

      /* READER SPLIT LAYOUT: LEFT CONTROLS | RIGHT LIVE PREVIEW */
      .reader-split-layout {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
        align-items: start;
      }
      @media (max-width: 820px) {
        .reader-split-layout {
          grid-template-columns: 1fr;
        }
      }
      .reader-controls-col {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px 14px;
      }
      @media (max-width: 540px) {
        .reader-controls-col {
          grid-template-columns: 1fr;
        }
      }
      .reader-preview-col {
        background: rgba(20, 16, 13, 0.64);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 16px 18px;
        color: var(--text-cream);
        min-height: 160px;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .reader-preview-badge {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-muted);
        margin-bottom: 8px;
      }
      .reader-preview-box {
        margin: 0 auto;
        color: var(--text-cream);
        transition: all 0.2s ease;
      }

      /* TOAST BANNER */
      .haraya-toast-banner {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 3000;
        max-width: 360px;
        background: rgba(16, 13, 10, 0.82);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 12px 30px rgba(0, 0, 0, 0.85);
        border: 1px solid var(--accent-primary);
        border-left: 4px solid var(--accent-primary);
        border-radius: 10px;
        padding: 12px 16px;
        color: var(--text-cream);
        font-size: 0.82rem;
        line-height: 1.45;
        animation: fadeSlideIn 0.22s ease;
      }
      body.theme-pure-hard-brown .haraya-toast-banner {
        background: #1a0f0a !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border-color: #8c6239 !important;
      }
      body.theme-black-glass .haraya-toast-banner {
        background: rgba(13, 9, 7, 0.82) !important;
        border-color: #3a2518 !important;
      }
      body.theme-black-glass .haraya-toast-banner:hover {
        border-color: #ffffff !important;
      }
    `;
    document.head.appendChild(style);
  }

  injectSettingsSuiteStyles();

  function applyDisplayAndThemePrefs(prefs) {
    if (!document.body) return;
    const p = prefs || window.getUserSettingsPrefs();
    document.body.classList.remove('theme-pure-hard-brown', 'theme-black-glass');
    if (p.theme === 'pure-hard-brown') {
      document.body.classList.add('theme-pure-hard-brown');
    } else if (p.theme === 'black-glass') {
      document.body.classList.add('theme-black-glass');
    }
    const root = document.documentElement;
    root.style.setProperty('--reader-font', FIXED_READER_FONT);
    root.style.setProperty('--reader-size', p.readerSize);
    root.style.setProperty('--reader-line-height', p.readerLineHeight);
    root.style.setProperty('--reader-width', p.readerWidth);
  }

  window.showHarayaToast = function (title, message) {
    if (!document.body) return;
    const prefs = window.getUserSettingsPrefs();
    if (prefs && prefs.notifPopout === false) return;
    const existing = document.getElementById('haraya-toast-banner');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = 'haraya-toast-banner';
    el.className = 'haraya-toast-banner';
    el.innerHTML = `
      <div style="font-weight:700; color:var(--accent-primary); margin-bottom:3px;">${escapeSetHTML(title)}</div>
      <div>${escapeSetHTML(message)}</div>
    `;
    document.body.appendChild(el);
    setTimeout(() => {
      if (el && el.parentElement) el.remove();
    }, 4000);
  };

  /* ================= HELPERS: COLLAPSIBLE BUILDERS ================= */
  function buildSubAccordion(subId, title, innerHTML, topNoticeHTML = '') {
    const isOpen = openSubSection === subId;
    return `
      ${topNoticeHTML}
      <div class="settings-sub-item ${isOpen ? 'open' : ''}">
        <button type="button" class="settings-sub-header" onclick="toggleSettingsSubSection('${subId}')">
          <span>${title}</span>
          <span class="settings-accordion-chevron">▼</span>
        </button>
        ${isOpen ? `<div class="settings-sub-body">${innerHTML}</div>` : ''}
      </div>
    `;
  }

  function buildGuardianMiniAccordion(itemId, title, innerHTML) {
    const isOpen = openGuardianItem === itemId;
    return `
      <div class="settings-mini-item ${isOpen ? 'open' : ''}">
        <button type="button" class="settings-mini-header" onclick="toggleGuardianSubItem('${itemId}')">
          <span>${title}</span>
          <span class="settings-accordion-chevron">▼</span>
        </button>
        ${isOpen ? `<div class="settings-mini-body">${innerHTML}</div>` : ''}
      </div>
    `;
  }

  /* ================= HELPER: READ CURRENT PROFILE ================= */
  function getProfileSnapshot() {
    const rec = typeof getCurrentUserRecord === 'function' ? getCurrentUserRecord() : null;
    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    const savedAvatar =
      localStorage.getItem(`haraya_avatar_${cleanUser}`) ||
      localStorage.getItem(`haraya_avatar_${rawUser}`) ||
      (rec && rec.photo) ||
      '../shared/avatars/avatar-1.jpg';
    const choiceUpper = String(
      (rec && rec.accountChoice) || sessionStorage.getItem('accountChoice') || ''
    ).toUpperCase().replace(/_/g, ' ');
    const typeUpper = String(
      (rec && (rec.accountTypeLabel || rec.accountType)) ||
        sessionStorage.getItem('loggedInAccountType') ||
        ''
    ).toUpperCase();
    const ageNum = parseInt(
      (rec && rec.age) || sessionStorage.getItem('verifiedAge') || '18',
      10
    );
    const isGuardianMode =
      choiceUpper === 'MINOR GUARDIAN' || typeUpper.includes('GUARDIAN');
    const isMinorOwn =
      !isGuardianMode &&
      (choiceUpper === 'MINOR OWN' ||
        choiceUpper === 'MINOR' ||
        typeUpper === 'MINOR' ||
        (!isNaN(ageNum) && ageNum < 18));
    const isAdultOnly = !isGuardianMode && !isMinorOwn;

    return {
      fullName:
        (rec && (`${rec.firstName || ''} ${rec.lastName || ''}`.trim() || rec.fullName)) ||
        sessionStorage.getItem('loggedInFirstName') ||
        cleanUser,
      username: cleanUser,
      savedAvatar,
      previewAvatar: pendingAvatarSelection || savedAvatar,
      cleanUser,
      rawUser,
      isGuardianMode,
      isMinorOwn,
      isAdultOnly
    };
  }

  /* ================= PROFILE ACCOUNT HANDLERS ================= */
  window.selectSettingsAvatar = function (src) {
    pendingAvatarSelection = src;
    window.renderSettingsSuite();
  };

  window.triggerDeviceAvatarUpload = function () {
    const inp = document.getElementById('settings-device-avatar-input');
    if (inp) inp.click();
  };

  window.handleDeviceAvatarFile = function (event) {
    const file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      pendingAvatarSelection = reader.result;
      window.renderSettingsSuite();
    };
    reader.readAsDataURL(file);
  };

  async function persistProfileAccountUpdate({ nextUsername, nextPassword, nextAvatar }) {
    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
    const normCurrentUser = rawUser.replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
    const cleanNextUser = String(nextUsername || '').replace(/^@+/, '').trim();
    const normNextUser = cleanNextUser.replace(/_/g, ' ').toLowerCase();

    const matchesMe = (u) => {
      if (!u) return false;
      const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
      const uClean = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      return (currentCustId && uId === currentCustId) || (normCurrentUser && uClean === normCurrentUser);
    };

    const applyUpdate = (u) => ({
      ...u,
      username: cleanNextUser,
      ...(nextAvatar ? { photo: nextAvatar } : {}),
      ...(nextPassword ? { password: nextPassword } : {})
    });

    ['haraya_registered_users', 'haraya_user_profiles'].forEach((key) => {
      try {
        const list = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(list)) return;
        const nextList = list.map((u) => (matchesMe(u) ? applyUpdate(u) : u));
        localStorage.setItem(key, JSON.stringify(nextList));
      } catch (e) {}
    });

    if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
      const store = getRegisteredUsers();
      if (Array.isArray(store)) {
        const nextStore = store.map((u) => (matchesMe(u) ? applyUpdate(u) : u));
        await saveRegisteredUsers(nextStore);
      }
    }

    if (nextAvatar) {
      try {
        localStorage.setItem(`haraya_avatar_${cleanNextUser}`, nextAvatar);
        localStorage.setItem(`haraya_avatar_${cleanNextUser.toLowerCase()}`, nextAvatar);
        if (rawUser) {
          localStorage.setItem(`haraya_avatar_${rawUser}`, nextAvatar);
        }
      } catch (e) {}
    }

    sessionStorage.setItem('loggedInUser', cleanNextUser);
    if (nextPassword) {
      sessionStorage.setItem('loggedInPassword', nextPassword);
    }

    const apiBase =
      window.HARAYA_API_BASE ||
      (window.location.port === '3000'
        ? window.location.origin
        : `http://${window.location.hostname}:3000`);
    try {
      await fetch(`${apiBase}/api/users`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: currentCustId || undefined,
          previousUsername: rawUser.replace(/^@+/, '').trim(),
          username: cleanNextUser,
          normUsername: normNextUser,
          ...(nextAvatar ? { photo: nextAvatar } : {}),
          ...(nextPassword ? { password: nextPassword } : {})
        })
      });
    } catch (e) {}
  }

  window.saveProfileAccountDetails = async function (event) {
    if (event) event.preventDefault();
    const snap = getProfileSnapshot();
    const usernameEl = document.getElementById('prof-edit-username');
    const currentPwEl = document.getElementById('prof-current-password');
    const newPwEl = document.getElementById('prof-edit-password');
    const fb = document.getElementById('profile-account-feedback');

    const nextUsername = (usernameEl ? usernameEl.value : '').replace(/^@+/, '').trim();
    const currentPw = currentPwEl ? currentPwEl.value : '';
    const newPw = newPwEl ? newPwEl.value : '';

    const setError = (msg) => {
      if (fb) {
        fb.style.color = 'var(--status-err)';
        fb.innerText = msg;
      }
    };

    if (!nextUsername) {
      setError('Username is required.');
      if (usernameEl) usernameEl.focus();
      return;
    }

    let passwordUpdated = false;
    if (newPw.length > 0) {
      const authResult = verifyCurrentAccountPassword(
        currentPw,
        'Please enter your current password before changing your password.'
      );
      if (!authResult.ok) {
        setError(authResult.message);
        if (currentPwEl) {
          currentPwEl.value = '';
          currentPwEl.focus();
        }
        return;
      }
      if (newPw.length < 6) {
        setError('New password must be at least 6 characters long.');
        if (newPwEl) newPwEl.focus();
        return;
      }
      if (currentPw === newPw) {
        setError('New password must be different from your current password.');
        if (newPwEl) newPwEl.focus();
        return;
      }
      passwordUpdated = true;
    }

    const nextAvatar = pendingAvatarSelection || snap.savedAvatar;
    await persistProfileAccountUpdate({
      nextUsername,
      nextPassword: passwordUpdated ? newPw : '',
      nextAvatar
    });

    pendingAvatarSelection = null;
    if (currentPwEl) currentPwEl.value = '';
    if (newPwEl) newPwEl.value = '';

    if (nextUsername !== snap.username) {
      recordEssentialActivity('Username Updated', `Changed username to @${nextUsername}`);
    }
    if (nextAvatar !== snap.savedAvatar) {
      recordEssentialActivity('Avatar Updated', 'Updated profile picture');
    }
    if (passwordUpdated) {
      recordEssentialActivity('Password Changed', 'Verified current password and updated password');
    }

    const statusMsg = passwordUpdated
      ? 'Profile changes and new password saved.'
      : 'Profile changes saved.';
    window.renderSettingsSuite(statusMsg);
  };

  /* ================= GUARDIAN PIN & MATURITY LOCK HANDLERS ================= */
  window.proceedToActivateMaturityLock = function () {
    showActivateMinorForm = true;
    window.renderSettingsSuite();
  };

  window.cancelActivateMaturityLock = function () {
    showActivateMinorForm = false;
    window.renderSettingsSuite();
  };

  window.unlockMatureContentInline = function (event) {
    if (event) event.preventDefault();
    const pinEl = document.getElementById('guardian-unlock-pin');
    const errEl = document.getElementById('guardian-unlock-err');
    const enteredPin = (pinEl ? pinEl.value : '').trim();
    const storedPin = getStoredGuardianPin();
    if (!enteredPin || (storedPin && enteredPin !== storedPin)) {
      if (errEl) errEl.innerText = 'Incorrect Guardian PIN.';
      return;
    }
    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    sessionStorage.setItem(`haraya_guardian_unlocked_${rawUser}`, 'true');
    sessionStorage.setItem(`haraya_guardian_unlocked_${cleanUser}`, 'true');
    recordEssentialActivity('Maturity Lock Unlocked', 'Unlocked mature (18+) content for session');
    window.renderSettingsSuite('', 'Mature (18+) content unlocked for this session.');
  };

  window.lockMatureContentInline = function () {
    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    sessionStorage.removeItem(`haraya_guardian_unlocked_${rawUser}`);
    sessionStorage.removeItem(`haraya_guardian_unlocked_${cleanUser}`);
    recordEssentialActivity('Maturity Lock Enabled', 'Locked mature (18+) content');
    window.renderSettingsSuite('', 'Mature (18+) content is now locked.');
  };

  window.saveGuardianPinSettings = async function (event) {
    if (event) event.preventDefault();
    const pwEl = document.getElementById('set-guardian-account-pw');
    const curPinEl = document.getElementById('set-guardian-current-pin');
    const pinEl = document.getElementById('set-guardian-pin');
    const confirmEl = document.getElementById('set-guardian-pin-confirm');
    const errEl = document.getElementById('guardian-changepin-err');
    const showPinErr = (msg) => {
      if (errEl) errEl.innerText = msg;
    };

    const auth = verifyCurrentAccountPassword(
      pwEl ? pwEl.value : '',
      'Please enter your account password for approval.'
    );
    if (!auth.ok) {
      showPinErr(auth.message);
      if (pwEl) pwEl.focus();
      return;
    }

    const currentPin = (curPinEl ? curPinEl.value : '').trim();
    const storedPin = getStoredGuardianPin();
    if (!currentPin) {
      showPinErr('Please enter your current Guardian PIN before changing it.');
      if (curPinEl) curPinEl.focus();
      return;
    }
    if (storedPin && currentPin !== storedPin) {
      showPinErr('Current Guardian PIN is incorrect.');
      if (curPinEl) {
        curPinEl.value = '';
        curPinEl.focus();
      }
      return;
    }

    const newPin = (pinEl ? pinEl.value : '').trim();
    const confirmPin = (confirmEl ? confirmEl.value : '').trim();
    if (!/^\d{4,6}$/.test(newPin)) {
      showPinErr('New Guardian PIN must be 4 to 6 numeric digits.');
      if (pinEl) pinEl.focus();
      return;
    }
    if (newPin !== confirmPin) {
      showPinErr('New Guardian PIN confirmation does not match.');
      if (confirmEl) confirmEl.focus();
      return;
    }
    if (currentPin === newPin) {
      showPinErr('New Guardian PIN must be different from your current Guardian PIN.');
      if (pinEl) pinEl.focus();
      return;
    }

    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    if (typeof persistUpdatedCustomerAccount === 'function') {
      await persistUpdatedCustomerAccount((u) => ({
        ...u,
        guardianPin: newPin
      }));
    }
    try {
      localStorage.setItem(`haraya_guardian_pin_${cleanUser}`, newPin);
      localStorage.setItem(`haraya_guardian_pin_${rawUser}`, newPin);
    } catch (e) {}

    openGuardianItem = null;
    recordEssentialActivity('Guardian PIN Changed', 'Verified current PIN and account password to update Guardian PIN');
    window.renderSettingsSuite('', 'Guardian PIN updated successfully.');
  };

  window.deactivateMaturityLockInline = async function (event) {
    if (event) event.preventDefault();
    const pwEl = document.getElementById('guardian-deactivate-account-pw');
    const pinEl = document.getElementById('guardian-deactivate-pin');
    const errEl = document.getElementById('guardian-deactivate-err');

    const auth = verifyCurrentAccountPassword(
      pwEl ? pwEl.value : '',
      'Please enter your account password for approval.'
    );
    if (!auth.ok) {
      if (errEl) errEl.innerText = auth.message;
      return;
    }

    const enteredPin = (pinEl ? pinEl.value : '').trim();
    const storedPin = getStoredGuardianPin();
    if (!enteredPin || (storedPin && enteredPin !== storedPin)) {
      if (errEl) errEl.innerText = 'Incorrect Guardian PIN.';
      return;
    }

    const rawUser = sessionStorage.getItem('loggedInUser') || '';
    const cleanUser = rawUser.replace(/^@+/, '');
    const nowIso = new Date().toISOString();
    if (typeof persistUpdatedCustomerAccount === 'function') {
      await persistUpdatedCustomerAccount((u) => {
        const history = Array.isArray(u.accountHistory) ? [...u.accountHistory] : [];
        history.push({
          from: "MINOR + Guardian's Credentials",
          to: 'ADULT',
          reason: 'Deactivated Maturity Lock in Settings',
          timestamp: nowIso
        });
        return {
          ...u,
          accountChoice: 'ADULT',
          accountType: 'ADULT',
          ageGroup: 'ADULT',
          matureRestricted: false,
          accountHistory: history
        };
      });
    }

    sessionStorage.setItem('accountChoice', 'ADULT');
    sessionStorage.setItem('ageGroup', 'ADULT');
    sessionStorage.setItem('loggedInAccountType', 'ADULT');
    sessionStorage.removeItem(`haraya_guardian_unlocked_${rawUser}`);
    sessionStorage.removeItem(`haraya_guardian_unlocked_${cleanUser}`);
    openGuardianItem = null;
    recordEssentialActivity('Maturity Lock Deactivated', 'Account reverted to ADULT');
    window.renderSettingsSuite('', 'Maturity Lock deactivated. Your account is now ADULT.');
  };

  /* ================= DELETE ACCOUNT HANDLER (3-DAY GRACE PERIOD) ================= */
  window.deleteCurrentCustomerAccount = async function (event) {
    if (event) event.preventDefault();
    const pwEl = document.getElementById('delete-account-password');
    const confirmEl = document.getElementById('delete-account-confirm');
    const errEl = document.getElementById('delete-account-err');
    const showErr = (msg) => {
      if (errEl) errEl.innerText = msg;
    };

    const auth = verifyCurrentAccountPassword(
      pwEl ? pwEl.value : '',
      'Please enter your current account password to confirm deletion.'
    );
    if (!auth.ok) {
      showErr(auth.message);
      if (pwEl) {
        pwEl.value = '';
        pwEl.focus();
      }
      return;
    }

    const typed = (confirmEl ? confirmEl.value : '').trim().toUpperCase();
    if (typed !== 'DELETE') {
      showErr('Please type DELETE in all caps to confirm.');
      if (confirmEl) confirmEl.focus();
      return;
    }

    if (!confirm('Your account will be permanently deleted in 3 days. Logging back in within 3 days will cancel the deletion. Continue?')) {
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const scheduledIso = new Date(nowMs + 3 * 24 * 60 * 60 * 1000).toISOString();

    const markPending = (u) => ({
      ...u,
      pendingDeletion: true,
      deletionRequestedAt: nowIso,
      deletionScheduledAt: scheduledIso,
      accountStatus: 'PENDING_DELETION'
    });

    if (typeof persistUpdatedCustomerAccount === 'function') {
      await persistUpdatedCustomerAccount(markPending);
    } else {
      const rawUser = (sessionStorage.getItem('loggedInUser') || '').trim();
      const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
      const normUser = rawUser.replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      const matchesMe = (u) => {
        if (!u) return false;
        const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
        const uClean = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
        return (currentCustId && uId === currentCustId) || (normUser && uClean === normUser);
      };
      ['haraya_registered_users', 'haraya_user_profiles'].forEach((key) => {
        try {
          const list = JSON.parse(localStorage.getItem(key) || '[]');
          if (!Array.isArray(list)) return;
          localStorage.setItem(key, JSON.stringify(list.map((u) => (matchesMe(u) ? markPending(u) : u))));
        } catch (e) {}
      });
      if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
        try {
          const store = getRegisteredUsers();
          if (Array.isArray(store)) {
            await saveRegisteredUsers(store.map((u) => (matchesMe(u) ? markPending(u) : u)));
          }
        } catch (e) {}
      }
    }

    recordEssentialActivity('Account Deletion Scheduled', 'Requested account deletion (3-day grace period)');
    alert('Your account is scheduled for deletion in 3 days. If you log back in before then, the deletion will be canceled.');
    if (typeof window.logout === 'function') {
      window.logout();
    } else {
      sessionStorage.clear();
      window.location.href = '../main/login.html';
    }
  };

  /* ================= SECTION 1: ACCOUNT & PROFILE ================= */
  function renderAccountProfileTab(guardianStatusMsg = '') {
    const snap = getProfileSnapshot();
    const avatarChoices = Array.from({ length: 12 }, (_, i) => `../shared/avatars/avatar-${i + 1}.jpg`);
    const isUnlocked =
      sessionStorage.getItem(`haraya_guardian_unlocked_${snap.rawUser}`) === 'true' ||
      sessionStorage.getItem(`haraya_guardian_unlocked_${snap.cleanUser}`) === 'true';

    const profileInner = `
      <div id="profile-account-feedback" style="font-size:0.8rem; font-weight:600; margin-bottom:10px; min-height:14px;"></div>
      <div class="settings-field-group">
        <label>Full Name</label>
        <div class="settings-readonly-box">
          <span>${escapeSetHTML(snap.fullName)}</span>
          <span class="settings-verified-tag">ID Verified • Locked</span>
        </div>
      </div>
      <form onsubmit="saveProfileAccountDetails(event)">
        <div class="settings-incident-grid" style="margin-top:0; gap:14px;">
          <div class="settings-field-group">
            <label for="prof-edit-username">Username *</label>
            <input type="text" id="prof-edit-username" required value="${escapeSetAttr(snap.username)}" placeholder="Enter username">
          </div>
          <div class="settings-field-group">
            <label for="prof-current-password">Current Password (Required to Change Password)</label>
            <input type="password" id="prof-current-password" autocomplete="current-password" placeholder="Enter current password">
          </div>
        </div>
        <div class="settings-field-group">
          <label for="prof-edit-password">New Password (Optional)</label>
          <input type="password" id="prof-edit-password" autocomplete="new-password" placeholder="Leave blank to keep current password">
        </div>
        <div class="settings-field-group">
          <label>Avatar</label>
          <div class="profile-avatar-split">
            <div class="profile-large-left">
              <div class="settings-profile-circle-lg">
                <img src="${escapeSetAttr(snap.previewAvatar)}" alt="Profile" onerror="this.src='../shared/avatars/avatar-1.jpg'">
              </div>
              <div class="profile-circle-caption">Profile</div>
            </div>
            <div class="avatar-picker-grid">
              ${avatarChoices
                .map(
                  (src, idx) => `
                    <button type="button" class="avatar-square-option ${snap.previewAvatar === src ? 'selected' : ''}"
                      onclick="selectSettingsAvatar('${escapeSetAttr(src)}')" title="Avatar ${idx + 1}">
                      <img src="${escapeSetAttr(src)}" alt="Avatar ${idx + 1}" onerror="this.style.display='none'">
                    </button>
                  `
                )
                .join('')}
              <button type="button" class="avatar-circle-upload-btn"
                onclick="triggerDeviceAvatarUpload()" title="Add profile from device"
                aria-label="Add profile from device">+</button>
              <input type="file" id="settings-device-avatar-input"
                accept="image/*" style="display:none;"
                onchange="handleDeviceAvatarFile(event)">
            </div>
          </div>
        </div>
        <button type="submit" class="form-btn" style="width:auto; padding:9px 18px;">Save Changes</button>
      </form>
    `;

    const guardianNotice = guardianStatusMsg
      ? `<div style="color: var(--status-ok); font-size: 0.84rem; font-weight: 600; margin-bottom: -2px;">${escapeSetHTML(guardianStatusMsg)}</div>`
      : '';

    let guardianCardHTML = '';
    if (snap.isMinorOwn) {
      guardianCardHTML = '';
    } else if (snap.isGuardianMode) {
      const unlockLockInner = isUnlocked
        ? `
          <p class="settings-card-sub">Mature (18+) content is currently
            <strong style="color:var(--status-ok);">Unlocked</strong> for this session.</p>
          <button type="button" class="form-btn secondary"
            style="width:auto; margin-top:0; padding:9px 18px;"
            onclick="lockMatureContentInline()">
            Lock Mature Content (18+)
          </button>
        `
        : `
          <p class="settings-card-sub">Mature (18+) content is currently
            <strong>Locked</strong>. Enter your Guardian PIN to unlock it for this session.</p>
          <div id="guardian-unlock-err" style="color:var(--status-err); font-size:0.8rem; font-weight:600; margin-bottom:8px; min-height:14px;"></div>
          <form onsubmit="unlockMatureContentInline(event)" style="display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end;">
            <div class="settings-field-group" style="flex:1; min-width:200px; margin-bottom:0;">
              <label for="guardian-unlock-pin">Enter Guardian PIN</label>
              <input type="password" id="guardian-unlock-pin" maxlength="6" required placeholder="4–6 digit PIN">
            </div>
            <button type="submit" class="form-btn" style="width:auto; margin-top:0; padding:10px 18px;">
              Unlock Mature Content
            </button>
          </form>
        `;

      const changePinInner = `
        <p class="settings-card-sub">Enter your account password for approval and your current Guardian PIN, then set your new 4–6 digit Guardian PIN.</p>
        <div id="guardian-changepin-err" style="color:var(--status-err); font-size:0.8rem; font-weight:600; margin-bottom:8px; min-height:14px;"></div>
        <form onsubmit="saveGuardianPinSettings(event)">
          <div class="settings-incident-grid" style="margin-top:0; gap:14px;">
            <div class="settings-field-group">
              <label for="set-guardian-account-pw">Account Password (Required for Approval) *</label>
              <input type="password" id="set-guardian-account-pw" required placeholder="Enter your account password">
            </div>
            <div class="settings-field-group">
              <label for="set-guardian-current-pin">Current Guardian PIN (4–6 digits) *</label>
              <input type="password" id="set-guardian-current-pin" maxlength="6" required placeholder="Enter current 4–6 digit PIN">
            </div>
          </div>
          <div class="settings-incident-grid" style="margin-top:0; gap:14px;">
            <div class="settings-field-group">
              <label for="set-guardian-pin">New Guardian PIN (4–6 digits) *</label>
              <input type="password" id="set-guardian-pin" maxlength="6" required placeholder="Enter new 4–6 digit PIN">
            </div>
            <div class="settings-field-group">
              <label for="set-guardian-pin-confirm">Confirm New Guardian PIN *</label>
              <input type="password" id="set-guardian-pin-confirm" maxlength="6" required placeholder="Re-enter PIN">
            </div>
          </div>
          <button type="submit" class="form-btn" style="width:auto; margin-top:0; padding:9px 18px;">Approve & Update Guardian PIN</button>
        </form>
      `;

      const deactivateInner = `
        <p class="settings-card-sub">
          Deactivating Maturity Lock will switch your account back from
          <strong>MINOR + Guardian's Credentials</strong> to <strong>ADULT</strong>.
          Enter your account password and Guardian PIN for approval.
        </p>
        <div id="guardian-deactivate-err" style="color:var(--status-err); font-size:0.8rem; font-weight:600; margin-bottom:8px; min-height:14px;"></div>
        <form onsubmit="deactivateMaturityLockInline(event)">
          <div class="settings-incident-grid" style="margin-top:0; gap:14px;">
            <div class="settings-field-group">
              <label for="guardian-deactivate-account-pw">Account Password (Required for Approval) *</label>
              <input type="password" id="guardian-deactivate-account-pw" required placeholder="Enter your account password">
            </div>
            <div class="settings-field-group">
              <label for="guardian-deactivate-pin">Confirm Guardian PIN *</label>
              <input type="password" id="guardian-deactivate-pin" maxlength="6" required placeholder="Enter current PIN">
            </div>
          </div>
          <button type="submit" class="wishlist-trash-btn" style="width:auto; height:auto; padding:10px 18px; font-size:0.82rem; font-weight:700;">
            Approve & Deactivate Maturity Lock
          </button>
        </form>
      `;

      const guardianInner = `
        <p class="settings-card-sub">
          Maturity Lock is currently <strong>Active</strong>
          (<strong>MINOR + Guardian's Credentials</strong>). Choose an option below:
        </p>
        <div class="settings-mini-stack">
          ${buildGuardianMiniAccordion('UNLOCK_LOCK', 'Set PIN to Unlock / Lock Mature Content', unlockLockInner)}
          ${buildGuardianMiniAccordion('CHANGE_PIN', 'Change PIN', changePinInner)}
          ${buildGuardianMiniAccordion('DEACTIVATE', 'Deactivate', deactivateInner)}
        </div>
      `;
      guardianCardHTML = buildSubAccordion('GUARDIAN', 'Guardian PIN & Maturity Lock', guardianInner, guardianNotice);
    } else if (snap.isAdultOnly) {
      const adultLockInner = !showActivateMinorForm
        ? `
          <div class="settings-note-box">
            <strong>Note:</strong> Activating Maturity Lock will switch your account from
            <strong>ADULT</strong> to <strong>MINOR + Guardian's Credentials</strong>.
            Once activated, you can lock and unlock mature (18+) content anytime using your Guardian PIN.
          </div>
          <button type="button" class="form-btn" style="width:auto; padding:9px 18px;" onclick="proceedToActivateMaturityLock()">
            Activate Maturity Lock
          </button>
        `
        : `
          <p class="settings-card-sub">
            Enter the minor's credentials and set a 4–6 digit Guardian PIN
            to activate Maturity Lock and switch to <strong>MINOR + Guardian's Credentials</strong>.
          </p>
          <div id="mg-settings-feedback" style="font-size: 0.82rem; font-weight: 600; margin-bottom: 10px; min-height: 16px;"></div>
          <form onsubmit="activateMinorGuardianFromSettings(event)">
            <div class="settings-incident-grid" style="margin-top: 0; gap: 14px;">
              <div class="settings-field-group">
                <label for="mg-minor-fname">Minor's First Name *</label>
                <input type="text" id="mg-minor-fname" required placeholder="First Name">
              </div>
              <div class="settings-field-group">
                <label for="mg-minor-lname">Minor's Last Name *</label>
                <input type="text" id="mg-minor-lname" required placeholder="Last Name">
              </div>
            </div>
            <div class="settings-incident-grid" style="margin-top: 0; gap: 14px;">
              <div class="settings-field-group">
                <label for="mg-minor-gender">Minor's Gender *</label>
                <select id="mg-minor-gender" required>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div class="settings-field-group">
                <label for="mg-minor-dob">Minor's Date of Birth *</label>
                <input type="date" id="mg-minor-dob" required>
              </div>
            </div>
            <div class="settings-field-group">
              <label for="mg-guardian-pin">Set Guardian PIN (4–6 digits) *</label>
              <input type="password" id="mg-guardian-pin" maxlength="6" required placeholder="Enter 4 to 6 digit PIN">
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button type="button" class="form-btn secondary" style="width:auto; margin-top:0; padding:9px 18px;" onclick="cancelActivateMaturityLock()">
                Cancel
              </button>
              <button type="submit" class="form-btn" style="width:auto; margin-top:0; padding:9px 18px;">
                Confirm & Activate Maturity Lock
              </button>
            </div>
          </form>
        `;
      guardianCardHTML = buildSubAccordion('GUARDIAN', 'Guardian PIN & Maturity Lock', adultLockInner, guardianNotice);
    }

    const sessionInner = `
      <p class="settings-card-sub">Sign out of your current session or cleanly reset local demo data while testing.</p>
      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <button type="button" class="form-btn secondary" style="width:auto; margin-top:0; padding:9px 18px;" onclick="logout()">
          Log Out of Session
        </button>
      </div>
    `;

    const deleteAccountInner = `
      <p class="settings-card-sub">
        Deleting your account starts a <strong>3-day waiting period</strong> before permanent deletion on your end.
        Logging back in within those 3 days will automatically cancel the deletion.
      </p>
      <div id="delete-account-err" style="color:var(--status-err); font-size:0.8rem; font-weight:600; margin-bottom:8px; min-height:14px;"></div>
      <form onsubmit="deleteCurrentCustomerAccount(event)">
        <div class="settings-incident-grid" style="margin-top:0; gap:14px;">
          <div class="settings-field-group">
            <label for="delete-account-password">Current Password *</label>
            <input type="password" id="delete-account-password" required autocomplete="current-password" placeholder="Enter your current password">
          </div>
          <div class="settings-field-group">
            <label for="delete-account-confirm">Type DELETE to Confirm *</label>
            <input type="text" id="delete-account-confirm" required autocomplete="off" placeholder="DELETE">
          </div>
        </div>
        <button type="submit" class="wishlist-trash-btn" style="width:auto; height:auto; padding:10px 18px; font-size:0.82rem; font-weight:700;">
          Delete My Account
        </button>
      </form>
    `;

    return `
      <div class="settings-stack">
        ${buildSubAccordion('PROFILE', 'Profile Account', profileInner)}
        ${guardianCardHTML}
        ${buildSubAccordion('SESSION', 'Session & Local Data Controls', sessionInner)}
        ${buildSubAccordion('DELETE_ACCOUNT', 'Delete Account', deleteAccountInner)}
      </div>
    `;
  }

  /* ================= SECTION 2: READING & DISPLAY PREFERENCES ================= */
  window.updateDisplayThemePref = function (themeVal) {
    const normalized = normalizeThemeId(themeVal);
    saveUserSettingsPrefs({ theme: normalized });
    const labelMap = {
      'warm-brown': 'Warm Brown (Default)',
      'pure-hard-brown': 'Pure Hard Brown',
      'black-glass': 'Black Brown'
    };
    recordEssentialActivity('Theme Changed', `Switched interface theme to ${labelMap[normalized]}`);
    window.renderSettingsSuite();
  };

  window.updateReaderDefaultPref = function (key, val) {
    saveUserSettingsPrefs({ [key]: val });
    const labels = {
      readerSize: 'Reader Font Size Changed',
      readerLineHeight: 'Reader Line Spacing Changed',
      readerWidth: 'Reader Column Width Changed'
    };
    recordEssentialActivity(labels[key] || 'Reader Preference Changed', `Updated ${key} to ${val}`);
    window.renderSettingsSuite();
  };

  function renderDisplayPrefsTab() {
    const prefs = window.getUserSettingsPrefs();
    const themeOptions = [
      { id: 'warm-brown', label: 'Warm Brown (Default)', cardClass: '' },
      { id: 'pure-hard-brown', label: 'Pure Hard Brown', cardClass: 'card-hard-brown' },
      { id: 'black-glass', label: 'Black Brown', cardClass: 'card-black-brown' }
    ];

    const themeInner = `
      <p class="settings-card-sub">Select the color palette for your reading and browsing interface.</p>
      <div class="settings-field-group" style="margin-bottom:0;">
        <label>Interface Theme</label>
        <div class="theme-cards-grid">
          ${themeOptions
            .map((t) => {
              const isSelected = prefs.theme === t.id;
              return `
                <button
                  type="button"
                  class="theme-preview-card ${t.cardClass} ${isSelected ? 'active' : ''}"
                  onclick="updateDisplayThemePref('${t.id}')"
                  aria-pressed="${isSelected}"
                >
                  <div class="theme-mini-canvas ${t.id === 'black-glass' ? 'black-brown' : t.id}">
                    <div class="theme-mini-topbar">
                      <span>Haraya Aklatan</span>
                      <span class="theme-mini-dots"><span></span><span></span><span></span></span>
                    </div>
                    <div class="theme-mini-body">
                      <div class="theme-mini-side">
                        <div class="theme-mini-bar"></div>
                        <div class="theme-mini-bar short"></div>
                      </div>
                      <div class="theme-mini-main">
                        <div class="theme-mini-bar"></div>
                        <div class="theme-mini-bar short"></div>
                        <div class="theme-mini-bar"></div>
                      </div>
                    </div>
                  </div>
                  <div class="theme-preview-footer">
                    <span class="theme-preview-title">${escapeSetHTML(t.label)}</span>
                    <span class="theme-preview-check">${isSelected ? '✓' : ''}</span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const readerInner = `
      <div class="reader-split-layout">
        <div class="reader-controls-col">
          <div class="settings-field-group" style="margin-bottom:0;">
            <label for="reader-size-select">Font Size</label>
            <select id="reader-size-select" onchange="updateReaderDefaultPref('readerSize', this.value)">
              <option value="14px" ${prefs.readerSize === '14px' ? 'selected' : ''}>Small (14px)</option>
              <option value="16px" ${prefs.readerSize === '16px' ? 'selected' : ''}>Medium (16px)</option>
              <option value="18px" ${prefs.readerSize === '18px' ? 'selected' : ''}>Large (18px)</option>
              <option value="20px" ${prefs.readerSize === '20px' ? 'selected' : ''}>Extra Large (20px)</option>
            </select>
          </div>
          <div class="settings-field-group" style="margin-bottom:0;">
            <label for="reader-lh-select">Line Spacing</label>
            <select id="reader-lh-select" onchange="updateReaderDefaultPref('readerLineHeight', this.value)">
              <option value="1.4" ${prefs.readerLineHeight === '1.4' ? 'selected' : ''}>Compact (1.4)</option>
              <option value="1.65" ${prefs.readerLineHeight === '1.65' ? 'selected' : ''}>Standard (1.65)</option>
              <option value="1.9" ${prefs.readerLineHeight === '1.9' ? 'selected' : ''}>Relaxed (1.9)</option>
            </select>
          </div>
          <div class="settings-field-group" style="margin-bottom:0; grid-column: 1 / -1;">
            <label for="reader-width-select">Column Width</label>
            <select id="reader-width-select" onchange="updateReaderDefaultPref('readerWidth', this.value)">
              <option value="600px" ${prefs.readerWidth === '600px' ? 'selected' : ''}>Narrow (600px)</option>
              <option value="720px" ${prefs.readerWidth === '720px' ? 'selected' : ''}>Balanced (720px)</option>
              <option value="900px" ${prefs.readerWidth === '900px' ? 'selected' : ''}>Wide (900px)</option>
            </select>
          </div>
        </div>
        <div class="reader-preview-col">
          <div class="reader-preview-badge">Live Reader Preview</div>
          <div class="reader-preview-box" style="font-family: ${prefs.readerFont}; font-size: ${prefs.readerSize}; line-height: ${prefs.readerLineHeight}; max-width: ${prefs.readerWidth};">
            "Ang hindi marunong lumingon sa pinanggalingan ay hindi makararating sa paroroonan." — Sample paragraph showing your active reader text size and spacing.
          </div>
        </div>
      </div>
    `;

    return `
      <div class="settings-stack">
        ${buildSubAccordion('THEME', 'Theme & Palette', themeInner)}
        ${buildSubAccordion('READER', 'Reader Defaults', readerInner)}
      </div>
    `;
  }

  /* ================= SECTION 3: NOTIFICATIONS ================= */
  window.toggleNotificationPref = function (prefKey, checked) {
    saveUserSettingsPrefs({ [prefKey]: Boolean(checked) });
    recordEssentialActivity(
      'Notification Preference Changed',
      `${prefKey} set to ${checked ? 'Enabled' : 'Disabled'}`
    );
  };

  function renderNotificationsTab() {
    const prefs = window.getUserSettingsPrefs();
    return `
      <label class="settings-checkbox-row">
        <div>
          <strong>Notification Pop-Out Banners</strong>
          <span>Show real-time toast alerts on screen when important updates arrive.</span>
        </div>
        <input type="checkbox" class="settings-switch" ${prefs.notifPopout ? 'checked' : ''}
          onchange="toggleNotificationPref('notifPopout', this.checked)">
      </label>
      <label class="settings-checkbox-row">
        <div>
          <strong>24-Hour Rental Expiration Alerts</strong>
          <span>Receive reminders 24 hours before an active book rental expires.</span>
        </div>
        <input type="checkbox" class="settings-switch" ${prefs.notifyExpiring24h ? 'checked' : ''}
          onchange="toggleNotificationPref('notifyExpiring24h', this.checked)">
      </label>
      <label class="settings-checkbox-row">
        <div>
          <strong>New Book Collection Releases</strong>
          <span>Get notified when new titles are published to Haraya Aklatan.</span>
        </div>
        <input type="checkbox" class="settings-switch" ${prefs.notifyNewSubmissions ? 'checked' : ''}
          onchange="toggleNotificationPref('notifyNewSubmissions', this.checked)">
      </label>
      <label class="settings-checkbox-row" style="margin-bottom:0;">
        <div>
          <strong>Book Upload & Payout Updates</strong>
          <span>Receive approval, rejection, rental, and monthly payout notifications for your uploaded books.</span>
        </div>
        <input type="checkbox" class="settings-switch" ${prefs.notifySubmissionStatus ? 'checked' : ''}
          onchange="toggleNotificationPref('notifySubmissionStatus', this.checked)">
      </label>
    `;
  }

  /* ================= SECTION 4: ACTIVITY HISTORY ================= */
  function renderPrivacyActivityTab() {
    const logs = getUserActivityLogs();
    const activityInner =
      logs.length === 0
        ? `<p style="color:var(--text-muted); font-size:0.84rem;">No activity history recorded yet.</p>`
        : `
          <div class="settings-activity-list">
            ${logs
              .map(
                (item) => `
                  <div class="settings-activity-item">
                    <div>
                      <div class="settings-activity-action">${escapeSetHTML(item.action)}</div>
                      ${item.detail ? `<div class="settings-activity-detail">${escapeSetHTML(item.detail)}</div>` : ''}
                    </div>
                    <div class="settings-activity-time">${escapeSetHTML(formatActivityDateTime(item.timestamp))}</div>
                  </div>
                `
              )
              .join('')}
          </div>
        `;
    return `
      <div class="settings-stack">
        ${buildSubAccordion('ACTIVITY_LOG', 'Activity History', activityInner)}
      </div>
    `;
  }

  /* ================= SECTION 5: INCIDENT REPORT (2 ROWS) ================= */
  window.submitCustomerIncidentReport = async function (event) {
    if (event) event.preventDefault();
    const catEl = document.getElementById('incident-category');
    const subEl = document.getElementById('incident-subject');
    const descEl = document.getElementById('incident-description');
    const fb = document.getElementById('incident-feedback');

    const category = String((catEl && catEl.value) || 'Other Concern').trim();
    const subject = String((subEl && subEl.value) || '').trim();
    const description = String((descEl && descEl.value) || '').trim();

    if (!subject || !description) {
      if (fb) {
        fb.style.color = 'var(--status-err)';
        fb.innerText = 'Please enter both a subject and a description.';
      }
      return;
    }

    const snap = getProfileSnapshot();
    const custId = String(sessionStorage.getItem('loggedInCustomerId') || 'CUST-001').trim().toUpperCase();
    const nowMs = Date.now();
    const storageKey = 'haraya_incident_reports_v1';

    let existing = [];
    if (typeof window.getIncidents === 'function') {
      const helperList = window.getIncidents();
      if (Array.isArray(helperList)) existing = helperList;
    }
    if (existing.length === 0) {
      try {
        const raw = localStorage.getItem(storageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) existing = parsed;
      } catch (e) {}
    }

    const maxNum = existing.reduce((max, r) => {
      const m = String((r && r.reportId) || '').match(/(\d+)/);
      const n = m ? parseInt(m[1], 10) : 0;
      return Math.max(max, isNaN(n) ? 0 : n);
    }, 0);
    const reportId = `INC-${String(maxNum + 1).padStart(3, '0')}`;

    const newReport = {
      reportId,
      customerId: custId,
      username: snap.username || 'customer',
      fullName: snap.fullName || snap.username || 'Customer',
      category,
      subject,
      description,
      status: 'OPEN',
      submittedAt: nowMs,
      updatedAt: nowMs
    };

    const nextList = [newReport, ...existing];
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextList));
    } catch (e) {}

    if (typeof window.saveIncidents === 'function') {
      await window.saveIncidents(nextList);
    } else {
      const apiBase =
        window.HARAYA_API_BASE ||
        (window.location && window.location.protocol.startsWith('http')
          ? window.location.origin
          : 'http://localhost:3000');
      try {
        await fetch(`${apiBase}/api/incidents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextList)
        });
      } catch (e) {}
    }

    recordEssentialActivity('Incident Report Submitted', `${reportId}: ${subject}`);
    if (subEl) subEl.value = '';
    if (descEl) descEl.value = '';
    window.renderSettingsSuite('', '');
    const updatedFb = document.getElementById('incident-feedback');
    if (updatedFb) {
      updatedFb.style.color = 'var(--status-ok)';
      updatedFb.innerText = `Incident report ${reportId} submitted.`;
    }
  };

  function renderSupportIncidentTab() {
    const myReports = typeof getMyIncidentReports === 'function' ? getMyIncidentReports() : [];
    const reportsListHTML =
      myReports.length === 0
        ? `<p style="color: #bfa181; font-size: 0.84rem; padding: 12px 0;">You have not submitted any incident reports yet.</p>`
        : `<div class="my-incident-list">
            ${myReports
              .map((r) => {
                const stUpper = String(r.status || 'OPEN').toUpperCase();
                const stLabel =
                  stUpper === 'IN_REVIEW' ? 'In Review' : stUpper === 'RESOLVED' ? 'Resolved' : 'Open';
                const dateText = r.submittedAt
                  ? new Date(r.submittedAt).toLocaleString('en-PH', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true
                    })
                  : '';
                return `
                  <div class="my-incident-item">
                    <div class="my-incident-top">
                      <strong style="font-family: monospace; font-size: 0.8rem; color: var(--text-cream);">${escapeSetHTML(r.reportId)}</strong>
                      <span class="my-incident-badge">${escapeSetHTML(stLabel)}</span>
                    </div>
                    <div style="font-weight: 700; font-size: 0.9rem; color: var(--text-cream); margin-bottom: 3px;">${escapeSetHTML(r.subject)}</div>
                    <div style="font-size: 0.74rem; color: var(--text-muted); margin-bottom: 6px;">${escapeSetHTML(r.category)} • ${escapeSetHTML(dateText)}</div>
                    <div style="font-size: 0.82rem; color: #d8d3c8; line-height: 1.45; white-space: pre-wrap;">${escapeSetHTML(r.description)}</div>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    return `
      <div class="settings-incident-rows">
        <!-- ROW 1: CLICKABLE SUBMITTED REPORTS BOX -->
        <div class="portal-box settings-reports-trigger-box" onclick="openSubmittedReportsModal()" role="button" tabindex="0" aria-label="Open My Submitted Reports">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:6px;">
            <h3 style="color: var(--accent-primary); font-size: 1.05rem; margin: 0;">My Submitted Reports (${myReports.length})</h3>
            <span style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted);">Click to view</span>
          </div>
          <div class="settings-reports-trigger-row">
            <p style="color: var(--text-muted); font-size: 0.82rem; margin: 0;">
              ${
                myReports.length === 0
                  ? 'You have not submitted any incident reports yet. Click this box to view your submitted reports.'
                  : `You have ${myReports.length} submitted report${myReports.length === 1 ? '' : 's'}. Click this box to view the status and details of reports you have sent.`
              }
            </p>
            <span class="settings-reports-cta">View Submitted Reports →</span>
          </div>
        </div>

        <!-- ROW 2: FULL-WIDTH INCIDENT REPORT FORM -->
        <div class="portal-box">
          <h3 style="color: var(--accent-primary); font-size: 1.05rem; margin-bottom: 6px;">Report an Incident</h3>
          <p style="color: var(--text-muted); font-size: 0.82rem; line-height: 1.5; margin-bottom: 16px;">
            Experiencing an issue with your account, rental, book upload, or payment? Submit an incident report directly to the backend team.
          </p>
          <div id="incident-feedback" style="font-size: 0.82rem; font-weight: 600; margin-bottom: 8px; min-height: 16px;"></div>
          <form id="customer-incident-form" onsubmit="submitCustomerIncidentReport(event)">
            <div class="settings-field-group">
              <label for="incident-category">Incident Category</label>
              <select id="incident-category" required>
                <option value="Rental / Expiration Issue">Rental / Expiration Issue</option>
                <option value="Account / Verification Issue">Account / Verification Issue</option>
                <option value="Book Upload / Payout Issue">Book Upload / Payout Issue</option>
                <option value="Website / Display Bug">Website / Display Bug</option>
                <option value="Other Concern">Other Concern</option>
              </select>
            </div>
            <div class="settings-field-group">
              <label for="incident-subject">Subject *</label>
              <input type="text" id="incident-subject" required placeholder="Brief summary of the incident">
            </div>
            <div class="settings-field-group">
              <label for="incident-description">Incident Description *</label>
              <textarea id="incident-description" rows="4" required placeholder="Describe what happened, including any Order ID or Book ID if applicable..."></textarea>
            </div>
            <button type="submit" class="form-btn">Submit Incident Report</button>
          </form>
        </div>
      </div>

      <!-- MODAL VIEWER FOR SUBMITTED INCIDENT REPORTS -->
      <div id="settings-submitted-reports-modal" class="settings-reports-modal-overlay ${isSubmittedReportsModalOpen ? 'open' : ''}" onclick="closeSubmittedReportsModal()">
        <div class="settings-reports-modal-card" onclick="event.stopPropagation()">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-brown); padding-bottom:10px; margin-bottom:12px;">
            <h3 style="color: var(--accent-primary); font-size: 1.08rem; margin: 0;">My Submitted Reports (${myReports.length})</h3>
            <button type="button" class="close-nav-btn" onclick="closeSubmittedReportsModal()" aria-label="Close Submitted Reports">×</button>
          </div>
          ${reportsListHTML}
        </div>
      </div>
    `;
  }

  /* ================= ACCORDION TOGGLE HANDLERS & MAIN RENDER ================= */
  window.toggleSettingsSection = function (sectionId) {
    openSettingsSection = openSettingsSection === sectionId ? null : sectionId;
    window.renderSettingsSuite();
  };

  window.toggleSettingsSubSection = function (subId) {
    openSubSection = openSubSection === subId ? null : subId;
    window.renderSettingsSuite();
  };

  window.toggleGuardianSubItem = function (itemId) {
    openGuardianItem = openGuardianItem === itemId ? null : itemId;
    window.renderSettingsSuite();
  };

  window.renderSettingsSuite = function (statusMessage = '', guardianStatusMsg = '') {
    const container = document.getElementById('dynamic-content');
    if (!container) return;
    applyDisplayAndThemePrefs();
    const sections = [
      { id: 'ACCOUNT', title: 'Account & Profile', render: () => renderAccountProfileTab(guardianStatusMsg) },
      { id: 'DISPLAY', title: 'Reading & Display Preferences', render: () => renderDisplayPrefsTab() },
      { id: 'NOTIFICATIONS', title: 'Notification', render: () => renderNotificationsTab() },
      { id: 'PRIVACY', title: 'Activity History', render: () => renderPrivacyActivityTab() },
      { id: 'SUPPORT', title: 'Incident Report', render: () => renderSupportIncidentTab() }
    ];

    container.innerHTML = `
      <div class="section-heading">Settings</div>
      ${
        statusMessage
          ? `<div style="color: var(--status-ok); font-size: 0.85rem; font-weight: 600; margin-top: 12px;">${escapeSetHTML(statusMessage)}</div>`
          : ''
      }
      <div class="settings-accordion-list">
        ${sections
          .map((sec) => {
            const isOpen = openSettingsSection === sec.id;
            return `
              <div class="settings-accordion-item ${isOpen ? 'open' : ''}">
                <button type="button" class="settings-accordion-header" onclick="toggleSettingsSection('${sec.id}')">
                  <span>${sec.title}</span>
                  <span class="settings-accordion-chevron">▼</span>
                </button>
                ${isOpen ? `<div class="settings-accordion-body">${sec.render()}</div>` : ''}
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  };

  if (document.body) {
    applyDisplayAndThemePrefs();
  } else {
    document.addEventListener('DOMContentLoaded', () => applyDisplayAndThemePrefs());
  }

  window.addEventListener('storage', (e) => {
    if (
      e.key === getPrefsStorageKey() ||
      e.key === GLOBAL_THEME_FALLBACK_KEY ||
      (e.key && e.key.startsWith('haraya_settings_prefs_'))
    ) {
      applyDisplayAndThemePrefs();
    }
  });
})();
