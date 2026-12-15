// frontend/upload-book.js
// Customer Book Upload Portal with line-by-line .txt chapter parsing, 2-row stacked layout,
// clickable submitted books modal viewer, warm brown glass theme,
// multi-author (+) support, multi-genre checkbox grid + inline + Category creation
// (maps to existing system genres if matched, or creates new ones), live cover preview,
// automatic image compression, and localStorage/API sync.

(function () {
  const SUBMISSIONS_STORAGE_KEY = 'haraya_book_submissions_v1';
  const CUSTOM_CATEGORIES_FALLBACK_KEY = 'haraya_custom_categories_v1';
  const FALLBACK_COVER =
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

  function resolveSubmissionsApiBase() {
    if (window.HARAYA_API_BASE) return window.HARAYA_API_BASE;
    if (window.location && window.location.protocol.startsWith('http')) {
      return window.location.origin;
    }
    return 'http://localhost:3000';
  }

  if (typeof window.getBookSubmissions !== 'function') {
    window.getBookSubmissions = function () {
      try {
        const raw = localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    };
  }

  if (typeof window.saveBookSubmissions !== 'function') {
    window.saveBookSubmissions = async function (list) {
      try {
        localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(list || []));
      } catch (e) {
        console.error('Failed to save book submissions:', e);
        return false;
      }
      try {
        await fetch(`${resolveSubmissionsApiBase()}/api/submissions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(list || [])
        });
      } catch (e) {}
      return true;
    };
  }

  function readMergedSubmissionsList() {
    const fromHelper =
      typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
    let fromLocal = [];
    try {
      const raw = localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) fromLocal = parsed;
    } catch (e) {}

    const map = new Map();
    [...(Array.isArray(fromHelper) ? fromHelper : []), ...fromLocal].forEach((s) => {
      if (!s || !s.submissionId) return;
      const key = String(s.submissionId).trim().toUpperCase();
      const prev = map.get(key);
      map.set(key, prev ? Object.assign({}, prev, s) : Object.assign({}, s));
    });
    return Array.from(map.values());
  }

  function readCatalogBooksForSubmissionSync() {
    if (typeof window.getCatalog === 'function') {
      const cat = window.getCatalog();
      if (Array.isArray(cat)) return cat;
    }
    try {
      const raw = localStorage.getItem('haraya_catalog_data') ?? localStorage.getItem('haraya_books');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function normalizeCategoryText(str) {
    return String(str || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitCustomerAuthorNames(rawAuthor) {
    if (Array.isArray(rawAuthor)) {
      return rawAuthor.map((a) => String(a || '').trim()).filter(Boolean);
    }
    return String(rawAuthor || '')
      .split(/\s*,\s*|\s*&\s*|\s+and\s+/i)
      .map((a) => a.trim())
      .filter(Boolean);
  }

  function getRawCustomerAuthorInputValues() {
    const primaryEl = document.getElementById('cust-upload-author');
    const listEl = document.getElementById('cust-upload-author-list');
    if (!primaryEl) return null;

    const values = [String(primaryEl.value || '')];
    if (listEl) {
      listEl.querySelectorAll('.cust-extra-author-input').forEach((inp) => {
        values.push(String(inp.value || ''));
      });
    }
    return values;
  }

  function collectCustomerUploadAuthors() {
    const rawValues = getRawCustomerAuthorInputValues() || [];
    const collected = [];
    rawValues.forEach((val) => {
      collected.push(...splitCustomerAuthorNames(val));
    });

    const seen = new Set();
    const unique = [];
    collected.forEach((name) => {
      const clean = String(name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(clean);
      }
    });
    return unique;
  }

  window.addCustomerAuthorInputRow = function (initialVal = '') {
    const listEl = document.getElementById('cust-upload-author-list');
    if (!listEl) return;

    const row = document.createElement('div');
    row.className = 'cust-multi-author-row';
    row.innerHTML = `
      <input type="text" class="cust-extra-author-input" placeholder="Additional author full name">
      <button type="button" class="cust-multi-author-remove-btn" onclick="removeCustomerAuthorInputRow(this)" title="Remove author">×</button>
    `;
    const newInput = row.querySelector('input');
    if (newInput && initialVal) {
      newInput.value = initialVal;
    }
    listEl.appendChild(row);
    writeUploadDraft();
    if (newInput) newInput.focus();
  };

  window.removeCustomerAuthorInputRow = function (btnEl) {
    const row = btnEl && btnEl.closest ? btnEl.closest('.cust-multi-author-row') : null;
    if (row) {
      row.remove();
      writeUploadDraft();
    }
  };

  function readLocalFallbackCategories() {
    try {
      const raw = localStorage.getItem(CUSTOM_CATEGORIES_FALLBACK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveLocalFallbackCategory(categoryName) {
    const clean = normalizeCategoryText(categoryName);
    if (!clean) return;
    try {
      const existing = readLocalFallbackCategories();
      if (!existing.some((c) => normalizeCategoryText(c).toLowerCase() === clean.toLowerCase())) {
        existing.push(clean);
        localStorage.setItem(CUSTOM_CATEGORIES_FALLBACK_KEY, JSON.stringify(existing));
      }
    } catch (e) {}
  }

  function getSelectedUploadGenres() {
    const groupEl = document.getElementById('cust-upload-genre-group');
    if (!groupEl) return [];
    const checked = Array.from(groupEl.querySelectorAll('input[type="checkbox"]:checked'))
      .map((cb) => normalizeCategoryText(cb.value))
      .filter(Boolean);
    return Array.from(new Set(checked));
  }

  // Splits .txt content line-by-line so each non-empty line is a chapter row
  function parseTxtLinesToChapters(rawText) {
    const cleanText = String(rawText || '').replace(/\r\n/g, '\n');
    const lines = cleanText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return lines.map((lineText, idx) => ({
      index: idx + 1,
      number: idx + 1,
      label: lineText,
      title: lineText,
      body: lineText,
      content: lineText
    }));
  }

  window.parseHarayaTxtChapters = parseTxtLinesToChapters;

  let uploadedCoverDataUrl = '';
  let uploadedTxtFileName = '';
  let uploadedTxtFileSize = '';
  let uploadedTxtContent = '';
  let uploadedParsedChapters = [];
  let lastSubmissionStatusMsg = '';
  let lastSubmissionStatusType = 'ok';
  let keepStatusBannerOnce = false;
  let isSubmittedBooksModalOpen = false;

  function getUploadDraftStorageKey() {
    const u = String(sessionStorage.getItem('loggedInUser') || 'guest')
      .replace(/^@+/, '')
      .trim()
      .toLowerCase();
    return `haraya_upload_draft_${u || 'guest'}`;
  }

  function readUploadDraft() {
    try {
      const raw = sessionStorage.getItem(getUploadDraftStorageKey());
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeUploadDraft(extra = {}) {
    try {
      const prev = readUploadDraft();
      const titleVal = document.getElementById('cust-upload-title')?.value;
      const rawAuthorInputs = getRawCustomerAuthorInputValues();
      const cleanedAuthors = rawAuthorInputs
        ? collectCustomerUploadAuthors()
        : Array.isArray(prev.authors)
          ? prev.authors
          : splitCustomerAuthorNames(prev.author || '');

      const groupEl = document.getElementById('cust-upload-genre-group');
      const selectedGenres = groupEl
        ? getSelectedUploadGenres()
        : Array.isArray(prev.genres)
          ? prev.genres
          : [];
      const yearVal = document.getElementById('cust-upload-year')?.value;
      const matureVal = document.getElementById('cust-upload-mature')?.value;
      const descVal = document.getElementById('cust-upload-desc')?.value;
      const p7Val = document.getElementById('cust-price-7d')?.value;
      const p15Val = document.getElementById('cust-price-15d')?.value;
      const p30Val = document.getElementById('cust-price-30d')?.value;
      const p60Val = document.getElementById('cust-price-60d')?.value;
      const p90Val = document.getElementById('cust-price-90d')?.value;

      const nextGenres = Array.isArray(extra.genres) ? extra.genres : selectedGenres;
      const nextAuthorInputs =
        rawAuthorInputs !== null
          ? rawAuthorInputs
          : Array.isArray(prev.authorInputs) && prev.authorInputs.length > 0
            ? prev.authorInputs
            : cleanedAuthors.length > 0
              ? cleanedAuthors
              : [''];

      const nextDraft = {
        ...prev,
        title: titleVal !== undefined ? titleVal : prev.title || '',
        authorInputs: nextAuthorInputs,
        authors: cleanedAuthors,
        author: cleanedAuthors.join(', '),
        genres: nextGenres,
        genre: nextGenres.join(', '),
        published: yearVal !== undefined ? yearVal : prev.published || '',
        mature: matureVal !== undefined ? matureVal : prev.mature || 'false',
        desc: descVal !== undefined ? descVal : prev.desc || '',
        price7d: p7Val !== undefined ? p7Val : prev.price7d || '85',
        price15d: p15Val !== undefined ? p15Val : prev.price15d || '150',
        price30d: p30Val !== undefined ? p30Val : prev.price30d || '250',
        price60d: p60Val !== undefined ? p60Val : prev.price60d || '450',
        price90d: p90Val !== undefined ? p90Val : prev.price90d || '600',
        coverDataUrl: uploadedCoverDataUrl || prev.coverDataUrl || '',
        txtFileName: uploadedTxtFileName || prev.txtFileName || '',
        txtFileSize: uploadedTxtFileSize || prev.txtFileSize || '',
        txtContent: uploadedTxtContent || prev.txtContent || '',
        parsedChapters:
          uploadedParsedChapters.length > 0 ? uploadedParsedChapters : prev.parsedChapters || [],
        ...extra
      };
      sessionStorage.setItem(getUploadDraftStorageKey(), JSON.stringify(nextDraft));
    } catch (e) {}
  }

  function clearUploadDraft() {
    uploadedCoverDataUrl = '';
    uploadedTxtFileName = '';
    uploadedTxtFileSize = '';
    uploadedTxtContent = '';
    uploadedParsedChapters = [];
    lastSubmissionStatusMsg = '';
    keepStatusBannerOnce = false;
    try {
      sessionStorage.removeItem(getUploadDraftStorageKey());
    } catch (e) {}
  }

  function attachUploadDraftListeners() {
    const ids = [
      'cust-upload-title',
      'cust-upload-year',
      'cust-upload-mature',
      'cust-upload-desc',
      'cust-price-7d',
      'cust-price-15d',
      'cust-price-30d',
      'cust-price-60d',
      'cust-price-90d'
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => writeUploadDraft());
      el.addEventListener('change', () => writeUploadDraft());
    });

    const authorListEl = document.getElementById('cust-upload-author-list');
    if (authorListEl) {
      authorListEl.addEventListener('input', () => writeUploadDraft());
      authorListEl.addEventListener('change', () => writeUploadDraft());
    }

    const genreGroup = document.getElementById('cust-upload-genre-group');
    if (genreGroup) {
      genreGroup.addEventListener('change', () => writeUploadDraft());
    }
  }

  (function injectUploadBookStyles() {
    const existing = document.getElementById('haraya-upload-book-styles');
    if (existing) existing.remove();

    const style = document.createElement('style');
    style.id = 'haraya-upload-book-styles';
    style.textContent = `
      .upload-portal-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
        margin-top: 8px;
        width: 100%;
      }
      .upload-card-box {
        background: rgba(34, 24, 18, 0.82);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid var(--border-brown, #8c6239);
        border-radius: 10px;
        padding: 18px 24px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
        width: 100%;
      }
      .upload-submitted-trigger-box {
        cursor: pointer;
        transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
      }
      .upload-submitted-trigger-box:hover {
        transform: translateY(-2px);
        background: rgba(45, 32, 24, 0.88);
        border-color: var(--accent-primary, #f5f2eb);
        box-shadow: 0 14px 34px rgba(0, 0, 0, 0.78), 0 0 12px var(--accent-glow, rgba(212, 163, 115, 0.22));
      }
      .upload-trigger-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
      }
      .upload-trigger-cta {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--accent-primary, #f5f2eb);
        text-decoration: underline;
        white-space: nowrap;
      }
      .upload-card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 10px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(168, 118, 69, 0.35);
      }
      .upload-card-title {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--accent-primary, #f5f2eb);
      }
      .upload-card-tag {
        font-size: 0.73rem;
        font-weight: 600;
        color: #d4b898;
      }
      .upload-pending-tag {
        font-size: 0.75rem;
        font-weight: 700;
        color: #f3b169;
      }
      .upload-section-label {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.75px;
        color: #e6c69c;
        margin: 12px 0 7px;
      }
      .upload-section-label:first-of-type {
        margin-top: 0;
      }
      .upload-feedback-banner {
        font-size: 0.82rem;
        font-weight: 700;
        margin-bottom: 10px;
        padding: 8px 12px;
        border-radius: 6px;
      }
      .upload-feedback-banner.ok {
        color: #9be894;
        background: rgba(75, 181, 67, 0.14);
        border: 1px solid rgba(75, 181, 67, 0.5);
      }
      .upload-feedback-banner.err {
        color: #ffb3b0;
        background: rgba(217, 83, 79, 0.16);
        border: 1px solid rgba(217, 83, 79, 0.55);
      }
      .upload-form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        margin-bottom: 10px;
        align-items: start;
      }
      @media (max-width: 600px) {
        .upload-form-row {
          grid-template-columns: 1fr;
        }
      }
      .upload-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 10px;
      }
      .upload-form-row .upload-field {
        margin-bottom: 0;
      }
      .upload-field label {
        font-size: 0.76rem;
        font-weight: 600;
        color: #dfc6a9;
      }
      .cust-multi-author-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .cust-multi-author-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .cust-multi-author-row input {
        flex: 1;
      }
      .cust-multi-author-remove-btn {
        width: 34px;
        height: 36px;
        border-radius: 6px;
        border: 1px solid rgba(217, 83, 79, 0.7);
        background: rgba(54, 20, 20, 0.85);
        color: #ff9c99;
        font-size: 1rem;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
        transition: all 0.2s ease;
      }
      .cust-multi-author-remove-btn:hover {
        background: rgba(217, 83, 79, 0.35);
        border-color: #ff9c99;
      }
      .upload-genre-label-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      .upload-genre-checkbox-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        background: rgba(22, 15, 11, 0.88);
        border: 1px solid rgba(168, 118, 69, 0.65);
        border-radius: 6px;
        padding: 10px 12px;
        max-height: 168px;
        overflow-y: auto;
      }
      @media (max-width: 560px) {
        .upload-genre-checkbox-grid {
          grid-template-columns: 1fr;
        }
      }
      .upload-genre-checkbox-item {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--text-cream, #f5f2eb);
        cursor: pointer;
        user-select: none;
      }
      .upload-genre-checkbox-item input[type="checkbox"] {
        width: 15px !important;
        height: 15px;
        padding: 0 !important;
        margin: 0;
        accent-color: var(--border-brown, #8c6239);
        cursor: pointer;
        flex-shrink: 0;
      }
      .upload-inline-cat-btn {
        padding: 4px 10px;
        font-size: 0.72rem;
        font-weight: 700;
        font-family: 'Montserrat', sans-serif;
        border-radius: 5px;
        border: 1px solid var(--border-brown, #8c6239);
        background: rgba(48, 34, 24, 0.92);
        color: var(--text-cream, #f5f2eb);
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
      }
      .upload-inline-cat-btn:hover {
        border-color: var(--accent-primary, #f5f2eb);
        background: rgba(92, 64, 51, 0.95);
      }
      .upload-inline-cat-btn.primary {
        background: var(--btn-brown, #5c4033);
        border-color: var(--border-brown, #8c6239);
      }
      .upload-inline-cat-wrap {
        display: none;
        margin-top: 6px;
        gap: 8px;
        align-items: center;
      }
      .upload-inline-cat-wrap.open {
        display: flex;
      }
      .upload-inline-cat-msg {
        font-size: 0.73rem;
        margin-top: 2px;
        min-height: 14px;
        line-height: 1.35;
      }
      .upload-field input,
      .upload-field select,
      .upload-field textarea {
        width: 100%;
        padding: 9px 12px;
        background: rgba(22, 15, 11, 0.84);
        border: 1px solid rgba(168, 118, 69, 0.65);
        border-radius: 6px;
        color: var(--text-cream, #f5f2eb);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.84rem;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
      }
      .upload-field input[type="file"] {
        padding: 6px 9px;
        font-size: 0.78rem;
      }
      .upload-field textarea {
        min-height: 76px;
        resize: vertical;
      }
      .upload-field input::placeholder,
      .upload-field textarea::placeholder {
        color: #a98d70;
      }
      .upload-field input:focus,
      .upload-field select:focus,
      .upload-field textarea:focus {
        background: rgba(28, 19, 14, 0.94);
        border-color: var(--accent-primary, #f5f2eb);
        box-shadow: 0 0 8px var(--accent-glow, rgba(212, 163, 115, 0.25));
      }
      .upload-media-group {
        background: rgba(26, 18, 13, 0.76);
        border: 1px solid rgba(168, 118, 69, 0.5);
        border-radius: 8px;
        padding: 12px 14px;
        margin-bottom: 10px;
      }
      .upload-txt-info {
        margin-top: 6px;
        font-size: 0.74rem;
        color: #9be894;
      }
      .upload-preview-box {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid rgba(168, 118, 69, 0.3);
      }
      .upload-preview-thumb {
        width: 46px;
        height: 64px;
        object-fit: cover;
        border-radius: 5px;
        border: 1px solid rgba(214, 174, 132, 0.65);
        flex-shrink: 0;
        background: #1e140f;
      }
      .upload-preview-title {
        font-size: 0.82rem;
        font-weight: 700;
        color: var(--text-cream, #f5f2eb);
        margin-bottom: 2px;
      }
      .upload-preview-desc {
        font-size: 0.74rem;
        color: #d4b898;
        line-height: 1.35;
      }
      .upload-tiers-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 12px;
      }
      @media (max-width: 640px) {
        .upload-tiers-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      .upload-tier-mini label {
        display: block;
        font-size: 0.72rem;
        color: #dfc6a9;
        margin-bottom: 3px;
      }
      .upload-submit-btn {
        margin-top: 8px !important;
        padding: 11px 16px !important;
      }
      .upload-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(5, 4, 4, 0.84);
        backdrop-filter: blur(4px);
        z-index: 2500;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .upload-modal-overlay.open {
        display: flex;
      }
      .upload-modal-card {
        width: 95vw;
        max-width: min(1120px, 95vw);
        max-height: 88vh;
        overflow-y: auto;
        background: rgba(34, 24, 18, 0.96);
        backdrop-filter: blur(12px);
        border: 1.5px solid var(--border-brown, #8c6239);
        border-radius: 12px;
        padding: 24px 28px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.9);
      }
      .upload-my-list {
        display: flex;
        flex-direction: column;
        gap: 14px;
        margin-top: 12px;
        width: 100%;
      }
      .upload-sub-card {
        display: flex;
        gap: 16px;
        background: rgba(24, 17, 12, 0.9);
        border: 1px solid rgba(168, 118, 69, 0.52);
        border-radius: 8px;
        padding: 14px 18px;
        align-items: flex-start;
        width: 100%;
      }
      .upload-sub-cover {
        width: 58px;
        height: 82px;
        object-fit: cover;
        border-radius: 5px;
        border: 1px solid rgba(214, 174, 132, 0.55);
        flex-shrink: 0;
      }
      .upload-sub-info {
        flex: 1;
        min-width: 0;
        width: 100%;
      }
      .upload-sub-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .upload-sub-id {
        font-family: monospace;
        font-size: 0.74rem;
        font-weight: 700;
        color: #d4b898;
      }
      .upload-status-pill {
        font-size: 0.68rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 999px;
        text-transform: uppercase;
        letter-spacing: 0.4px;
      }
      .upload-status-pill.pending {
        background: rgba(217, 130, 43, 0.2);
        border: 1px solid #d9822b;
        color: #f7c38a;
      }
      .upload-status-pill.approved {
        background: rgba(75, 181, 67, 0.2);
        border: 1px solid var(--status-ok, #4bb543);
        color: #9be894;
      }
      .upload-status-pill.rejected {
        background: rgba(217, 83, 79, 0.2);
        border: 1px solid var(--status-err, #d9534f);
        color: #ffb3b0;
      }
      .upload-sub-title {
        font-size: 0.94rem;
        font-weight: 700;
        color: var(--text-cream, #f5f2eb);
        margin-bottom: 2px;
      }
      .upload-sub-meta {
        font-size: 0.76rem;
        color: #d4b898;
        line-height: 1.45;
      }
      .upload-sub-note {
        margin-top: 8px;
        font-size: 0.78rem;
        color: #f5f2eb;
        background: rgba(18, 12, 9, 0.85);
        border-left: 2px solid var(--accent-primary, #f5f2eb);
        padding: 8px 12px;
        border-radius: 4px;
        width: 100%;
      }
    `;
    document.head.appendChild(style);
  })();

  function escapeUploadHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeUploadAttr(str) {
    const AMP = String.fromCharCode(38);
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, AMP + 'amp;')
      .replace(/"/g, AMP + 'quot;')
      .replace(/'/g, AMP + '#39;')
      .replace(/</g, AMP + 'lt;')
      .replace(/>/g, AMP + 'gt;');
  }

  function formatUploadDate(ts) {
    if (!ts) return 'N/A';
    if (typeof window.formatLocalDateTime === 'function') {
      return window.formatLocalDateTime(ts);
    }
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function formatFileSize(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  function getCurrentSubmitterInfo() {
    if (typeof getCurrentUserRecord === 'function') {
      const rec = getCurrentUserRecord();
      if (rec) {
        return {
          customerId: String(rec.customerId || 'CUST-001').trim().toUpperCase(),
          username: String(rec.username || sessionStorage.getItem('loggedInUser') || 'Customer')
            .replace(/^@+/, '')
            .trim(),
          fullName: String(rec.fullName || rec.username || 'Customer').trim()
        };
      }
    }
    const rawUser = String(sessionStorage.getItem('loggedInUser') || 'Customer')
      .replace(/^@+/, '')
      .trim();
    const first = sessionStorage.getItem('loggedInFirstName') || '';
    const last = sessionStorage.getItem('loggedInLastName') || '';
    return {
      customerId: String(sessionStorage.getItem('loggedInCustomerId') || 'CUST-001')
        .trim()
        .toUpperCase(),
      username: rawUser,
      fullName: `${first} ${last}`.trim() || rawUser
    };
  }

  function getAvailableUploadGenres() {
    const dbCats = typeof getCategories === 'function' ? getCategories() : [];
    const fallbackCats = readLocalFallbackCategories();
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const bookGenres = (Array.isArray(catalog) ? catalog : [])
      .flatMap((b) => {
        if (!b) return [];
        const out = [];
        if (Array.isArray(b.genres)) out.push(...b.genres);
        if (typeof b.genre === 'string') out.push(...b.genre.split(','));
        if (typeof b.category === 'string') out.push(...b.category.split(','));
        return out;
      })
      .filter(Boolean);

    const merged = [];
    const seen = new Set();
    [
      'Classic',
      'Poetry',
      'Folklore',
      'Historical Fiction',
      'History',
      'Mystery',
      'Contemporary',
      ...(Array.isArray(dbCats) ? dbCats : []),
      ...fallbackCats,
      ...bookGenres
    ].forEach((g) => {
      const clean = normalizeCategoryText(g);
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(clean);
      }
    });

    return merged;
  }

  function findMatchingSystemGenre(inputGenre, genresList) {
    const clean = normalizeCategoryText(inputGenre);
    if (!clean) return null;
    const list = Array.isArray(genresList) ? genresList : getAvailableUploadGenres();
    return list.find((g) => normalizeCategoryText(g).toLowerCase() === clean.toLowerCase()) || null;
  }

  window.toggleCustomerCategoryInput = function (forceState) {
    const wrap = document.getElementById('cust-inline-cat-wrap');
    const inp = document.getElementById('cust-inline-cat-input');
    const msg = document.getElementById('cust-inline-cat-msg');
    if (!wrap) return;
    const isVisible = wrap.classList.contains('open');
    const nextVisible = typeof forceState === 'boolean' ? forceState : !isVisible;
    wrap.classList.toggle('open', nextVisible);
    if (msg) msg.textContent = '';
    if (nextVisible && inp) {
      inp.value = '';
      inp.focus();
    }
  };

  window.addCustomerUploadCategory = function () {
    const groupEl = document.getElementById('cust-upload-genre-group');
    const inp = document.getElementById('cust-inline-cat-input');
    const msg = document.getElementById('cust-inline-cat-msg');
    if (!groupEl || !inp) return;

    const rawVal = normalizeCategoryText(inp.value);
    if (!rawVal) {
      if (msg) {
        msg.style.color = '#ffb3b0';
        msg.textContent = 'Please enter a genre or category name.';
      }
      inp.focus();
      return;
    }

    const systemGenres = getAvailableUploadGenres();
    const matchedSystemGenre = findMatchingSystemGenre(rawVal, systemGenres);

    if (matchedSystemGenre) {
      // Falls into the existing system genre and checks it
      let matchedCb = Array.from(groupEl.querySelectorAll('input[type="checkbox"]')).find(
        (cb) => normalizeCategoryText(cb.value).toLowerCase() === matchedSystemGenre.toLowerCase()
      );
      if (!matchedCb) {
        const idx = groupEl.querySelectorAll('input[type="checkbox"]').length;
        const cbId = `cust-upload-genre-cb-${idx}`;
        const labelEl = document.createElement('label');
        labelEl.className = 'upload-genre-checkbox-item';
        labelEl.setAttribute('for', cbId);

        const cbEl = document.createElement('input');
        cbEl.type = 'checkbox';
        cbEl.id = cbId;
        cbEl.name = 'cust-upload-genre';
        cbEl.value = matchedSystemGenre;
        cbEl.checked = true;

        const spanEl = document.createElement('span');
        spanEl.textContent = matchedSystemGenre;

        labelEl.appendChild(cbEl);
        labelEl.appendChild(spanEl);
        groupEl.appendChild(labelEl);
        matchedCb = cbEl;
      } else {
        matchedCb.checked = true;
      }

      writeUploadDraft({ genres: getSelectedUploadGenres() });
      window.toggleCustomerCategoryInput(false);
      if (msg) {
        msg.style.color = '#f7c38a';
        msg.textContent = `Matched existing system category "${matchedSystemGenre}" and checked it.`;
      }
      return;
    }

    // Does not exist in system -> create a new category and check it
    if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
      const currentCats = getCategories();
      if (!currentCats.some((c) => normalizeCategoryText(c).toLowerCase() === rawVal.toLowerCase())) {
        currentCats.push(rawVal);
        Promise.resolve(saveCategories(currentCats)).catch(() => {});
      }
    }
    saveLocalFallbackCategory(rawVal);

    const idx = groupEl.querySelectorAll('input[type="checkbox"]').length;
    const cbId = `cust-upload-genre-cb-${idx}`;
    const labelEl = document.createElement('label');
    labelEl.className = 'upload-genre-checkbox-item';
    labelEl.setAttribute('for', cbId);

    const cbEl = document.createElement('input');
    cbEl.type = 'checkbox';
    cbEl.id = cbId;
    cbEl.name = 'cust-upload-genre';
    cbEl.value = rawVal;
    cbEl.checked = true;

    const spanEl = document.createElement('span');
    spanEl.textContent = rawVal;

    labelEl.appendChild(cbEl);
    labelEl.appendChild(spanEl);
    groupEl.appendChild(labelEl);

    writeUploadDraft({ genres: getSelectedUploadGenres() });
    window.toggleCustomerCategoryInput(false);
    if (msg) {
      msg.style.color = '#9be894';
      msg.textContent = `New category "${rawVal}" created and checked.`;
    }
  };

  function compressBookCoverImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve('');
        img.onload = () => {
          try {
            const maxW = 360;
            const maxH = 520;
            let w = img.width;
            let h = img.height;
            const ratio = Math.min(maxW / w, maxH / h, 1);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.78));
          } catch (e) {
            resolve('');
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readTxtBookFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read .txt file'));
      reader.onload = (ev) => resolve(String(ev.target.result || ''));
      reader.readAsText(file);
    });
  }

  function resolveEffectiveSubmissionStatus(sub, catalogBooks = []) {
    const rawStatus = String((sub && sub.status) || 'Pending').trim();
    const lower = rawStatus.toLowerCase();
    if (lower !== 'approved') return rawStatus || 'Pending';

    const pubIdUpper = String((sub && sub.publishedBookId) || '').trim().toUpperCase();
    const subIdUpper = String((sub && sub.submissionId) || '').trim().toUpperCase();
    const titleLower = String((sub && sub.title) || '').trim().toLowerCase();

    const matchedBook = catalogBooks.find((b) => {
      if (!b) return false;
      const bId = String(b.bookId || b.id || '').trim().toUpperCase();
      const bSubId = String(b.submissionId || '').trim().toUpperCase();
      const bTitle = String(b.title || '').trim().toLowerCase();
      return (
        (pubIdUpper && bId === pubIdUpper) ||
        (subIdUpper && bSubId === subIdUpper) ||
        (String(b.uploadedBy || '').toLowerCase() === 'customer' && titleLower && bTitle === titleLower)
      );
    });

    if (matchedBook && matchedBook.available === false) {
      return 'Deleted';
    }
    return rawStatus;
  }

  function getMyBookSubmissions() {
    const all = readMergedSubmissionsList();
    const catalogBooks = readCatalogBooksForSubmissionSync();
    const me = getCurrentSubmitterInfo();
    const myUserLower = me.username.toLowerCase();
    const myIdUpper = me.customerId.toUpperCase();

    return all
      .filter((s) => {
        if (!s) return false;
        const sUser = String(s.submittedByUsername || '')
          .replace(/^@+/, '')
          .trim()
          .toLowerCase();
        const sId = String(s.submittedByCustomerId || '').trim().toUpperCase();
        return (myUserLower && sUser === myUserLower) || (myIdUpper && sId === myIdUpper);
      })
      .map((s) => ({
        ...s,
        status: resolveEffectiveSubmissionStatus(s, catalogBooks)
      }))
      .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  }

  window.openMySubmittedBooksModal = function () {
    isSubmittedBooksModalOpen = true;
    const modal = document.getElementById('my-submitted-books-modal');
    if (modal) modal.classList.add('open');
  };

  window.closeMySubmittedBooksModal = function () {
    isSubmittedBooksModalOpen = false;
    const modal = document.getElementById('my-submitted-books-modal');
    if (modal) modal.classList.remove('open');
  };

  window.handleUploadCoverFileChange = async function (event) {
    writeUploadDraft();
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    const previewImg = document.getElementById('upload-live-cover-img');
    if (!file) {
      uploadedCoverDataUrl = '';
      writeUploadDraft({ coverDataUrl: '' });
      if (previewImg) previewImg.src = FALLBACK_COVER;
      return;
    }
    const compressed = await compressBookCoverImage(file);
    if (compressed) {
      uploadedCoverDataUrl = compressed;
      writeUploadDraft({ coverDataUrl: compressed });
      if (previewImg) previewImg.src = compressed;
    }
  };

  window.handleUploadManuscriptTxtChange = async function (event) {
    writeUploadDraft();
    const inputEl = event && event.target ? event.target : null;
    const file = inputEl && inputEl.files ? inputEl.files[0] : null;
    const infoEl = document.getElementById('upload-txt-parse-status');

    if (!file) {
      uploadedTxtFileName = '';
      uploadedTxtFileSize = '';
      uploadedTxtContent = '';
      uploadedParsedChapters = [];
      writeUploadDraft({
        txtFileName: '',
        txtFileSize: '',
        txtContent: '',
        parsedChapters: []
      });
      if (infoEl) infoEl.textContent = '';
      return;
    }

    if (!/\.txt$/i.test(file.name)) {
      if (infoEl) {
        infoEl.style.color = '#ffb3b0';
        infoEl.textContent = 'Book file must be a .txt file so each line becomes a chapter row.';
      }
      inputEl.value = '';
      uploadedTxtFileName = '';
      uploadedTxtFileSize = '';
      uploadedTxtContent = '';
      uploadedParsedChapters = [];
      writeUploadDraft({
        txtFileName: '',
        txtFileSize: '',
        txtContent: '',
        parsedChapters: []
      });
      return;
    }

    try {
      const text = await readTxtBookFile(file);
      const parsed = parseTxtLinesToChapters(text);
      uploadedTxtFileName = file.name;
      uploadedTxtFileSize = formatFileSize(file.size);
      uploadedTxtContent = text;
      uploadedParsedChapters = parsed;
      writeUploadDraft({
        txtFileName: uploadedTxtFileName,
        txtFileSize: uploadedTxtFileSize,
        txtContent: uploadedTxtContent,
        parsedChapters: uploadedParsedChapters
      });
      if (infoEl) {
        infoEl.style.color = '#9be894';
        infoEl.textContent = `Loaded ${file.name} (${uploadedTxtFileSize}) • ${parsed.length} chapter row${parsed.length === 1 ? '' : 's'}`;
      }
    } catch (e) {
      if (infoEl) {
        infoEl.style.color = '#ffb3b0';
        infoEl.textContent = 'Unable to read the selected .txt file.';
      }
    }
  };

  window.submitCustomerBookUpload = async function (event) {
    if (event) event.preventDefault();

    const draft = readUploadDraft();
    const title = (document.getElementById('cust-upload-title')?.value || '').trim();
    const authorList = collectCustomerUploadAuthors();
    const author = authorList.join(', ');
    const rawGenres = getSelectedUploadGenres();

    if (rawGenres.length === 0) {
      writeUploadDraft();
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg = 'Please select at least one Genre / Category.';
      keepStatusBannerOnce = true;
      window.renderUploadBookPortal();
      return;
    }

    const systemGenres = getAvailableUploadGenres();
    const genreList = Array.from(
      new Set(
        rawGenres.map((g) => {
          const matched = findMatchingSystemGenre(g, systemGenres);
          return matched || g;
        })
      )
    );
    const genre = genreList.join(', ');

    if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
      const currentCats = getCategories();
      let catChanged = false;
      genreList.forEach((g) => {
        if (!currentCats.some((c) => normalizeCategoryText(c).toLowerCase() === g.toLowerCase())) {
          currentCats.push(g);
          catChanged = true;
        }
      });
      if (catChanged) {
        Promise.resolve(saveCategories(currentCats)).catch(() => {});
      }
    }
    genreList.forEach((g) => saveLocalFallbackCategory(g));

    const published = (document.getElementById('cust-upload-year')?.value || '').trim() || 'N/A';
    const mature = document.getElementById('cust-upload-mature')?.value === 'true';
    const desc = (document.getElementById('cust-upload-desc')?.value || '').trim();
    const manuscriptInput = document.getElementById('cust-upload-manuscript');
    const manuscriptFile =
      manuscriptInput && manuscriptInput.files && manuscriptInput.files[0]
        ? manuscriptInput.files[0]
        : null;

    if (!title || authorList.length === 0 || !desc) {
      writeUploadDraft();
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg = 'Please fill in all required fields (Title, Author, and Description).';
      keepStatusBannerOnce = true;
      window.renderUploadBookPortal();
      return;
    }

    if (manuscriptFile && !/\.txt$/i.test(manuscriptFile.name)) {
      writeUploadDraft();
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg = 'Book file must be a .txt file so each line becomes a chapter row.';
      keepStatusBannerOnce = true;
      window.renderUploadBookPortal();
      return;
    }

    const activeTxtContent = uploadedTxtContent || draft.txtContent || '';
    const activeTxtName = manuscriptFile
      ? manuscriptFile.name
      : uploadedTxtFileName || draft.txtFileName || '';
    const activeTxtSize = manuscriptFile
      ? formatFileSize(manuscriptFile.size)
      : uploadedTxtFileSize || draft.txtFileSize || '';

    let finalTxtContent = activeTxtContent;
    if (manuscriptFile && !finalTxtContent) {
      try {
        finalTxtContent = await readTxtBookFile(manuscriptFile);
      } catch (e) {}
    }

    const chapters = finalTxtContent
      ? parseTxtLinesToChapters(finalTxtContent)
      : Array.isArray(draft.parsedChapters)
        ? draft.parsedChapters
        : [];

    const pricing = [
      { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('cust-price-7d')?.value) || 85 },
      { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('cust-price-15d')?.value) || 150 },
      { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('cust-price-30d')?.value) || 250 },
      { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('cust-price-60d')?.value) || 450 },
      { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('cust-price-90d')?.value) || 600 }
    ];

    const allSubs = readMergedSubmissionsList();
    const maxSubNum = allSubs.reduce((max, s) => {
      const n = parseInt(String((s && s.submissionId) || '').replace(/\D/g, ''), 10) || 0;
      return Math.max(max, n);
    }, 0);
    const nextSubId = `SUB-${String(maxSubNum + 1).padStart(3, '0')}`;

    const me = getCurrentSubmitterInfo();
    const finalCover = uploadedCoverDataUrl || draft.coverDataUrl || FALLBACK_COVER;

    const newSubmission = {
      submissionId: nextSubId,
      title: title,
      author: author,
      authors: authorList,
      genre: genre,
      genres: genreList,
      category: genre,
      published: published,
      publishedYear: published,
      mature: mature,
      cover: finalCover,
      desc: desc,
      pricing: pricing,
      manuscriptFileName: activeTxtName,
      manuscriptFileSize: activeTxtSize,
      manuscriptText: finalTxtContent,
      bookFileName: activeTxtName,
      txtContent: finalTxtContent,
      fullText: finalTxtContent,
      chapters: chapters,
      submittedByUsername: me.username,
      submittedByName: me.fullName,
      submittedByCustomerId: me.customerId,
      submittedAt: Date.now(),
      status: 'Pending'
    };

    const updatedList = [newSubmission, ...allSubs];

    let savedOk = true;
    try {
      localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(updatedList));
    } catch (err) {
      newSubmission.cover = FALLBACK_COVER;
      try {
        localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(updatedList));
      } catch (err2) {
        savedOk = false;
      }
    }

    if (!savedOk) {
      writeUploadDraft();
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg =
        'Could not save submission because browser storage is full. Try clearing old browser data and submitting again.';
      keepStatusBannerOnce = true;
      window.renderUploadBookPortal();
      return;
    }

    // Sync to backend without blocking the UI
    if (typeof window.saveBookSubmissions === 'function') {
      Promise.resolve(window.saveBookSubmissions(updatedList)).catch(() => {});
    } else {
      fetch(`${resolveSubmissionsApiBase()}/api/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedList)
      }).catch(() => {});
    }

    clearUploadDraft();
    lastSubmissionStatusType = 'ok';
    lastSubmissionStatusMsg = `"${title}" (${nextSubId}) was sent to the developer for review!`;
    keepStatusBannerOnce = true;
    window.renderUploadBookPortal();
  };

  window.renderUploadBookPortal = function () {
    const container = document.getElementById('dynamic-content');
    if (!container) return;

    const statusToShow = keepStatusBannerOnce ? lastSubmissionStatusMsg : '';
    const statusTypeToShow = lastSubmissionStatusType;
    lastSubmissionStatusMsg = '';
    keepStatusBannerOnce = false;

    const draft = readUploadDraft();
    if (draft.coverDataUrl && !uploadedCoverDataUrl) uploadedCoverDataUrl = draft.coverDataUrl;
    if (draft.txtFileName && !uploadedTxtFileName) uploadedTxtFileName = draft.txtFileName;
    if (draft.txtFileSize && !uploadedTxtFileSize) uploadedTxtFileSize = draft.txtFileSize;
    if (draft.txtContent && !uploadedTxtContent) uploadedTxtContent = draft.txtContent;
    if (Array.isArray(draft.parsedChapters) && draft.parsedChapters.length > 0 && uploadedParsedChapters.length === 0) {
      uploadedParsedChapters = draft.parsedChapters;
    }

    const draftAuthorInputs =
      Array.isArray(draft.authorInputs) && draft.authorInputs.length > 0
        ? draft.authorInputs
        : Array.isArray(draft.authors) && draft.authors.length > 0
          ? draft.authors
          : splitCustomerAuthorNames(draft.author || '');
    const primaryAuthorVal = draftAuthorInputs[0] || '';
    const extraAuthorVals = draftAuthorInputs.slice(1);

    const genres = getAvailableUploadGenres();
    const draftGenresRaw = Array.isArray(draft.genres)
      ? draft.genres
      : typeof draft.genre === 'string' && draft.genre.trim()
        ? draft.genre.split(',').map((s) => normalizeCategoryText(s)).filter(Boolean)
        : [];

    draftGenresRaw.forEach((dg) => {
      const cleanDg = normalizeCategoryText(dg);
      if (cleanDg && !findMatchingSystemGenre(cleanDg, genres)) {
        genres.push(cleanDg);
      }
    });

    const selectedGenresLower =
      draftGenresRaw.length > 0
        ? draftGenresRaw.map((g) => normalizeCategoryText(g).toLowerCase())
        : genres.length > 0
          ? [String(genres[0]).toLowerCase()]
          : [];

    const mySubs = getMyBookSubmissions();
    const pendingCount = mySubs.filter(
      (s) => String(s.status || 'Pending').toLowerCase() === 'pending'
    ).length;

    const selectedMature = draft.mature === 'true';
    const previewCoverSrc = uploadedCoverDataUrl || draft.coverDataUrl || FALLBACK_COVER;
    const activeTxtName = uploadedTxtFileName || draft.txtFileName || '';
    const activeTxtSize = uploadedTxtFileSize || draft.txtFileSize || '';
    const activeChapterCount =
      uploadedParsedChapters.length > 0
        ? uploadedParsedChapters.length
        : Array.isArray(draft.parsedChapters)
          ? draft.parsedChapters.length
          : 0;

    const submittedListHTML =
      mySubs.length === 0
        ? `<p style="color: #d4b898; font-size: 0.85rem; line-height: 1.55;">
             You haven't uploaded any books yet. Fill out the Book Submission Form to submit a book for developer review.
           </p>`
        : `<div class="upload-my-list">
            ${mySubs
              .map((s) => {
                const stLower = String(s.status || 'Pending').toLowerCase();
                const pillClass =
                  stLower === 'approved'
                    ? 'approved'
                    : stLower === 'rejected' || stLower === 'deleted'
                      ? 'rejected'
                      : 'pending';
                const tiersText = Array.isArray(s.pricing)
                  ? s.pricing.map((t) => `${t.duration}: ₱${t.price}`).join(' • ')
                  : '';
                const chCount = Array.isArray(s.chapters) ? s.chapters.length : 0;
                const genreDisplay = Array.isArray(s.genres) && s.genres.length > 0
                  ? s.genres.join(', ')
                  : (s.genre || s.category || 'General');
                const authorDisplay = Array.isArray(s.authors) && s.authors.length > 0
                  ? s.authors.join(', ')
                  : (s.author || 'Unknown Author');
                return `
                  <div class="upload-sub-card">
                    <img src="${escapeUploadAttr(s.cover || FALLBACK_COVER)}"
                         alt="${escapeUploadAttr(s.title)}"
                         class="upload-sub-cover"
                         onerror="this.src='${FALLBACK_COVER}'">
                    <div class="upload-sub-info">
                      <div class="upload-sub-top">
                        <span class="upload-sub-id">${escapeUploadHTML(s.submissionId)}${s.publishedBookId ? ` → ${escapeUploadHTML(s.publishedBookId)}` : ''}</span>
                        <span class="upload-status-pill ${pillClass}">${escapeUploadHTML((s.status || 'Pending').toUpperCase())}</span>
                      </div>
                      <div class="upload-sub-title">${escapeUploadHTML(s.title)}</div>
                      <div class="upload-sub-meta">
                        by <strong>${escapeUploadHTML(authorDisplay)}</strong> • ${escapeUploadHTML(genreDisplay)} • ${escapeUploadHTML(s.published || 'N/A')} • ${s.mature ? '18+' : 'All Age'}<br>
                        Submitted: ${escapeUploadHTML(formatUploadDate(s.submittedAt))}
                        ${s.manuscriptFileName ? `<br>File: ${escapeUploadHTML(s.manuscriptFileName)}${s.manuscriptFileSize ? ` (${escapeUploadHTML(s.manuscriptFileSize)})` : ''}${chCount ? ` • ${chCount} Chapter Row${chCount === 1 ? '' : 's'}` : ''}` : ''}
                        ${tiersText ? `<br>Tiers: ${escapeUploadHTML(tiersText)}` : ''}
                      </div>
                      ${s.desc ? `<div class="upload-sub-note"><strong>Synopsis:</strong> ${escapeUploadHTML(s.desc)}</div>` : ''}
                      ${
                        s.reviewNote
                          ? `<div class="upload-sub-note"><strong>Developer Note:</strong> ${escapeUploadHTML(s.reviewNote)}</div>`
                          : ''
                      }
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="upload-portal-grid">
        <!-- ROW 1: CLICKABLE SUBMITTED BOOKS BOX -->
        <div class="upload-card-box upload-submitted-trigger-box" onclick="openMySubmittedBooksModal()" role="button" tabindex="0" aria-label="Open My Submitted Books">
          <div class="upload-card-header" style="margin-bottom: 6px; padding-bottom: 6px;">
            <div class="upload-card-title">My Submitted Books (${mySubs.length})</div>
            <div class="upload-pending-tag">${pendingCount} Pending</div>
          </div>
          <div class="upload-trigger-row">
            <p style="color: #d4b898; font-size: 0.84rem; line-height: 1.5; margin: 0;">
              ${
                mySubs.length === 0
                  ? "You haven't uploaded any books yet. Click this box to view your submitted books."
                  : `You have ${mySubs.length} submitted book${mySubs.length === 1 ? '' : 's'} (${pendingCount} pending review). Click this box to view your submitted books.`
              }
            </p>
            <div class="upload-trigger-cta">View Submitted Books →</div>
          </div>
        </div>

        <!-- ROW 2: FULL-WIDTH BOOK SUBMISSION FORM -->
        <div class="upload-card-box">
          <div class="upload-card-header">
            <div class="upload-card-title">Book Submission Form</div>
            <div class="upload-card-tag">Requires Developer Approval</div>
          </div>

          ${
            statusToShow
              ? `<div class="upload-feedback-banner ${statusTypeToShow}">${escapeUploadHTML(statusToShow)}</div>`
              : ''
          }

          <form id="customer-book-upload-form" onsubmit="submitCustomerBookUpload(event)">
            <div class="upload-section-label">1. Book Details</div>
            <div class="upload-form-row">
              <div class="upload-field">
                <label for="cust-upload-title">Book Title *</label>
                <input type="text" id="cust-upload-title" required placeholder="Enter book title" value="${escapeUploadAttr(draft.title || '')}">
              </div>
              <div class="upload-field">
                <div class="upload-genre-label-row">
                  <label for="cust-upload-author" style="margin: 0;">Author Full Name(s) *</label>
                  <button type="button" class="upload-inline-cat-btn" onclick="addCustomerAuthorInputRow()" title="Add another author">+</button>
                </div>
                <div id="cust-upload-author-list" class="cust-multi-author-list">
                  <input type="text" id="cust-upload-author" required placeholder="e.g., Nick Joaquin" value="${escapeUploadAttr(primaryAuthorVal)}">
                  ${extraAuthorVals
                    .map(
                      (extraName) => `
                        <div class="cust-multi-author-row">
                          <input type="text" class="cust-extra-author-input" value="${escapeUploadAttr(extraName)}" placeholder="Additional author full name">
                          <button type="button" class="cust-multi-author-remove-btn" onclick="removeCustomerAuthorInputRow(this)" title="Remove author">×</button>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="upload-form-row">
              <div class="upload-field">
                <div class="upload-genre-label-row">
                  <label style="margin: 0;">Genre / Category (Select one or more) *</label>
                  <button type="button" class="upload-inline-cat-btn" onclick="toggleCustomerCategoryInput()">+ Category</button>
                </div>
                <div id="cust-upload-genre-group" class="upload-genre-checkbox-grid">
                  ${genres
                    .map((g, i) => {
                      const isChecked = selectedGenresLower.includes(String(g).toLowerCase());
                      const cbId = `cust-upload-genre-cb-${i}`;
                      return `
                        <label class="upload-genre-checkbox-item" for="${escapeUploadAttr(cbId)}">
                          <input type="checkbox" id="${escapeUploadAttr(cbId)}" name="cust-upload-genre" value="${escapeUploadAttr(g)}" ${isChecked ? 'checked' : ''}>
                          <span>${escapeUploadHTML(g)}</span>
                        </label>
                      `;
                    })
                    .join('')}
                </div>
                <div id="cust-inline-cat-wrap" class="upload-inline-cat-wrap">
                  <input type="text" id="cust-inline-cat-input" placeholder="New genre (e.g., Sci-Fi, Biography)" style="flex: 1;" onkeydown="if (event.key === 'Enter') { event.preventDefault(); addCustomerUploadCategory(); }">
                  <button type="button" class="upload-inline-cat-btn primary" onclick="addCustomerUploadCategory()">Add</button>
                  <button type="button" class="upload-inline-cat-btn" onclick="toggleCustomerCategoryInput(false)">Cancel</button>
                </div>
                <div id="cust-inline-cat-msg" class="upload-inline-cat-msg"></div>
              </div>
              <div class="upload-field">
                <label for="cust-upload-year">Published Year</label>
                <input type="text" id="cust-upload-year" placeholder="e.g., 2026" value="${escapeUploadAttr(draft.published || '')}">
              </div>
            </div>

            <div class="upload-field">
              <label for="cust-upload-mature">Target Audience</label>
              <select id="cust-upload-mature">
                <option value="false" ${!selectedMature ? 'selected' : ''}>All Age (General Patronage)</option>
                <option value="true" ${selectedMature ? 'selected' : ''}>18+ (Adults Only)</option>
              </select>
            </div>

            <div class="upload-section-label">2. Cover Photo & Book File (.txt)</div>
            <div class="upload-media-group">
              <div class="upload-form-row" style="margin-bottom: 0;">
                <div class="upload-field" style="margin-bottom: 0;">
                  <label for="cust-upload-cover-file">Cover Photo</label>
                  <input type="file" id="cust-upload-cover-file" accept="image/*" onchange="handleUploadCoverFileChange(event)">
                </div>
                <div class="upload-field" style="margin-bottom: 0;">
                  <label for="cust-upload-manuscript">Book File (.txt)</label>
                  <input type="file" id="cust-upload-manuscript" accept=".txt,text/plain" onchange="handleUploadManuscriptTxtChange(event)">
                  <div id="upload-txt-parse-status" class="upload-txt-info">
                    ${
                      activeTxtName
                        ? `Loaded ${escapeUploadHTML(activeTxtName)}${activeTxtSize ? ` (${escapeUploadHTML(activeTxtSize)})` : ''}${activeChapterCount > 0 ? ` • ${activeChapterCount} chapter row${activeChapterCount === 1 ? '' : 's'}` : ''}`
                        : ''
                    }
                  </div>
                </div>
              </div>

              <div class="upload-preview-box">
                <img id="upload-live-cover-img" src="${escapeUploadAttr(previewCoverSrc)}" alt="Live Cover Preview" class="upload-preview-thumb" onerror="this.src='${FALLBACK_COVER}'">
                <div>
                  <div class="upload-preview-title">Live Cover Preview</div>
                  <div class="upload-preview-desc">Upload a cover photo to preview it here, and attach a .txt book file so each line appears as a chapter row when rented and opened.</div>
                </div>
              </div>
            </div>

            <div class="upload-section-label">3. Suggested Rental Pricing Tiers (₱)</div>
            <div class="upload-field">
              <div class="upload-tiers-grid">
                <div class="upload-tier-mini">
                  <label for="cust-price-7d">7 Days</label>
                  <input type="number" id="cust-price-7d" value="${escapeUploadAttr(draft.price7d || '85')}" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-15d">15 Days</label>
                  <input type="number" id="cust-price-15d" value="${escapeUploadAttr(draft.price15d || '150')}" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-30d">30 Days</label>
                  <input type="number" id="cust-price-30d" value="${escapeUploadAttr(draft.price30d || '250')}" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-60d">60 Days</label>
                  <input type="number" id="cust-price-60d" value="${escapeUploadAttr(draft.price60d || '450')}" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-90d">90 Days</label>
                  <input type="number" id="cust-price-90d" value="${escapeUploadAttr(draft.price90d || '600')}" min="1" step="0.01" required>
                </div>
              </div>
            </div>

            <div class="upload-section-label">4. Synopsis</div>
            <div class="upload-field">
              <label for="cust-upload-desc">Book Description / Synopsis *</label>
              <textarea id="cust-upload-desc" rows="2" required placeholder="Brief summary of your book...">${escapeUploadHTML(draft.desc || '')}</textarea>
            </div>

            <button type="submit" class="form-btn upload-submit-btn">Submit Book for Review</button>
          </form>
        </div>
      </div>

      <!-- MODAL VIEWER FOR SUBMITTED BOOKS -->
      <div id="my-submitted-books-modal" class="upload-modal-overlay ${isSubmittedBooksModalOpen ? 'open' : ''}" onclick="closeMySubmittedBooksModal()">
        <div class="upload-modal-card" onclick="event.stopPropagation()">
          <div class="upload-card-header">
            <div class="upload-card-title">My Submitted Books (${mySubs.length})</div>
            <button type="button" class="close-nav-btn" onclick="closeMySubmittedBooksModal()" aria-label="Close Submitted Books">×</button>
          </div>
          ${submittedListHTML}
        </div>
      </div>
    `;

    attachUploadDraftListeners();
  };

  window.addEventListener('harayaDataSynced', () => {
    if (typeof currentView !== 'undefined' && currentView === 'upload') {
      writeUploadDraft();
      window.renderUploadBookPortal();
    }
  });

  window.addEventListener('storage', (e) => {
    if (
      (e.key === SUBMISSIONS_STORAGE_KEY || e.key === 'haraya_catalog_data' || e.key === 'haraya_books') &&
      typeof currentView !== 'undefined' &&
      currentView === 'upload'
    ) {
      writeUploadDraft();
      window.renderUploadBookPortal();
    }
  });
})();
