// backend/books.js
// Manages the Book Collection section: unique ascending Book IDs, newest-to-oldest display,
// Author ID beside Author Name per line (for multi-author books), compact "..." toggle for 3+ authors,
// multi-author (+), multi-genre checkboxes, inline + Category creation,
// Available / Unavailable status control, submission status sync,
// single-book server upserts for 250+ books, and automatic Authors Directory sync/pruning.

let bookSearchQuery = '';
let selectedGenreFilter = 'ALL';
let selectedAuthorFilter = 'ALL';
let selectedYearFilter = 'ALL';
let selectedAgeFilter = 'ALL';
let selectedStatusFilter = 'ALL';
let selectedTierPreviewByBook = {};
let expandedAuthorsByBook = {};

const FALLBACK_BOOK_COVER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="170" viewBox="0 0 120 170"><rect width="120" height="170" fill="#231914"/><rect x="8" y="8" width="104" height="154" rx="4" fill="none" stroke="#8c6239" stroke-width="2"/><text x="60" y="88" text-anchor="middle" fill="#d4b898" font-family="sans-serif" font-size="12" font-weight="700">HARAYA</text></svg>'
  );

const DEFAULT_TIERS_LIST = [
  { duration: '7 Days', days: 7, price: 85 },
  { duration: '15 Days', days: 15, price: 150 },
  { duration: '30 Days', days: 30, price: 250 },
  { duration: '60 Days', days: 60, price: 450 },
  { duration: '90 Days', days: 90, price: 600 }
];

const DEFAULT_BACKEND_BOOKS = [];

(function injectBackendBooksTableStyles() {
  if (document.getElementById('backend-books-table-styles')) return;
  const style = document.createElement('style');
  style.id = 'backend-books-table-styles';
  style.textContent = `
    .dev-workspace { padding: 18px 20px 50px !important; }
    .dev-panel.books-panel-wide { padding: 20px; }
    .books-panel-wide .dev-toolbar { gap: 10px; }
    .books-panel-wide .dev-toolbar-actions { gap: 8px; }
    .books-panel-wide .dev-toolbar-actions .dev-select,
    .books-panel-wide .dev-toolbar-actions .dev-btn { padding: 7px 10px; font-size: 0.78rem; }

    .dev-table.books-collection-table { width: 100%; table-layout: auto; border-collapse: collapse; }
    .dev-table.books-collection-table th {
      text-align: center !important;
      vertical-align: middle;
      white-space: normal;
      line-height: 1.28;
      padding: 10px 6px;
      font-size: 0.7rem;
    }
    .dev-table.books-collection-table td { padding: 10px 6px; vertical-align: middle; font-size: 0.82rem; }

    .books-collection-table th.col-book-id,
    .books-collection-table td.col-book-id { width: 8.5%; min-width: 96px; white-space: nowrap; text-align: center; }
    .books-collection-table th.col-book-title,
    .books-collection-table td.col-book-title { width: 22.5%; min-width: 210px; }
    .books-collection-table th.col-book-genre,
    .books-collection-table td.col-book-genre { width: 10.5%; min-width: 92px; text-align: center; }
    .books-collection-table th.col-book-author,
    .books-collection-table td.col-book-author { width: 13%; min-width: 122px; text-align: center; }
    .book-author-name { color: var(--text-cream); font-weight: 600; line-height: 1.3; }
    .book-author-id { font-family: monospace; font-size: 0.72rem; color: var(--text-muted); margin-top: 3px; }
    .book-author-line {
      color: var(--text-cream);
      font-weight: 600;
      line-height: 1.35;
      margin-top: 2px;
    }
    .book-author-line:first-child {
      margin-top: 0;
    }
    .book-author-line-id {
      font-family: monospace;
      font-size: 0.72rem;
      color: var(--text-muted);
      font-weight: 500;
    }
    .book-authors-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 4px;
      padding: 1px 8px;
      border-radius: 999px;
      border: 1px solid rgba(140, 98, 57, 0.55);
      background: rgba(38, 29, 23, 0.85);
      color: var(--text-muted);
      font-family: monospace;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1.2;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .book-authors-toggle-btn:hover,
    .book-authors-toggle-btn.expanded {
      border-color: var(--accent-primary);
      background: var(--btn-brown);
      color: var(--text-cream);
    }
    .book-authors-extra-dropdown {
      margin-top: 6px;
      padding: 6px 8px;
      border-radius: 6px;
      background: rgba(16, 13, 10, 0.96);
      border: 1px solid rgba(140, 98, 57, 0.55);
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .books-collection-table th.col-book-year,
    .books-collection-table td.col-book-year { width: 8%; min-width: 72px; text-align: center; white-space: nowrap; }
    .books-collection-table th.col-book-price,
    .books-collection-table td.col-book-price { width: 13.5%; min-width: 142px; white-space: nowrap; text-align: center; }
    .books-collection-table th.col-book-audience,
    .books-collection-table td.col-book-audience { width: 10%; min-width: 104px; white-space: nowrap; text-align: center; }
    .books-collection-table th.col-book-status,
    .books-collection-table td.col-book-status { width: 11.5%; min-width: 132px; white-space: nowrap; text-align: center; }
    .books-collection-table th.col-book-edit,
    .books-collection-table td.col-book-edit { width: 2.5%; min-width: 40px; text-align: center; }

    .book-title-cell-wrap { display: flex; align-items: center; gap: 12px; text-align: left; }
    .book-title-cell-text { font-weight: 700; color: var(--text-cream); line-height: 1.35; word-break: break-word; }
    .price-tier-select-compact { padding: 4px 5px !important; font-size: 0.74rem !important; }

    .inline-status-select {
      font-family: 'Montserrat', sans-serif;
      font-size: 0.71rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 5px 6px;
      border-radius: 5px;
      cursor: pointer;
      outline: none;
      text-align: center;
    }
    .inline-status-select.audience-select { min-width: 96px; }
    .inline-status-select.availability-select { min-width: 126px; }
    .inline-status-select.ok { background: rgba(24, 42, 22, 0.92); border: 1px solid var(--status-ok); color: #7ee276; }
    .inline-status-select.err { background: rgba(54, 20, 20, 0.92); border: 1px solid var(--status-err); color: #ff9c99; }
    .inline-status-select option { background: #14100d; color: #f5f2eb; font-weight: 600; text-transform: none; }

    .book-edit-icon-btn {
      width: 32px; height: 32px; border-radius: 6px;
      background: rgba(38, 29, 23, 0.95); border: 1px solid var(--border-brown); color: var(--text-cream);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .book-edit-icon-btn:hover { background: var(--btn-brown-hover); border-color: var(--text-cream); }

    .book-modal-wide-form {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .book-modal-wide-form .dev-form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      width: 100%;
    }
    .book-media-split-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      width: 100%;
    }
    .book-modal-wide-form .dev-field,
    .book-media-split-grid .dev-field {
      width: 100%;
      min-width: 0;
      margin-bottom: 0;
    }
    .book-modal-wide-form input[type="text"],
    .book-modal-wide-form input[type="number"],
    .book-modal-wide-form input[type="file"],
    .book-modal-wide-form select,
    .book-modal-wide-form textarea {
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
    }

    .multi-author-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .multi-author-extra-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .multi-author-extra-row input {
      flex: 1;
    }
    .multi-author-remove-btn {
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
    }
    .multi-author-remove-btn:hover {
      background: rgba(217, 83, 79, 0.35);
      border-color: #ff9c99;
    }

    .genre-checkbox-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      background: rgba(24, 20, 17, 0.96);
      border: 1px solid var(--border-brown);
      border-radius: 6px;
      padding: 10px 12px;
      max-height: 168px;
      overflow-y: auto;
    }
    .genre-checkbox-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-cream);
      cursor: pointer;
      user-select: none;
    }
    .genre-checkbox-item input[type="checkbox"] {
      width: 15px !important;
      height: 15px;
      accent-color: var(--border-brown);
      cursor: pointer;
      flex-shrink: 0;
    }

    @media (max-width: 680px) {
      .book-modal-wide-form .dev-form-grid,
      .book-media-split-grid,
      .genre-checkbox-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(style);
})();

function escapeBookHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escapeBookAttr(str) {
  const AMP = String.fromCharCode(38);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, AMP + 'amp;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/'/g, AMP + '#39;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;');
}

function splitAuthorNames(rawAuthor) {
  if (Array.isArray(rawAuthor)) {
    return rawAuthor.map((a) => String(a || '').trim()).filter(Boolean);
  }
  return String(rawAuthor || '')
    .split(/\s*,\s*|\s*&\s*|\s+and\s+/i)
    .map((a) => a.trim())
    .filter(Boolean);
}

function formatAuthorWithIdLine(authorName, lookupMap) {
  const cleanName = String(authorName || '').trim();
  const aid = (lookupMap && lookupMap.get(cleanName.toLowerCase())) || 'AUTH-000';
  return `
    <div class="book-author-line">
      ${escapeBookHTML(cleanName)} <span class="book-author-line-id">(${escapeBookHTML(aid)})</span>
    </div>
  `;
}

function renderAuthorCellHTML(item, authorIdMap) {
  const names =
    Array.isArray(item.authorNames) && item.authorNames.length > 0
      ? item.authorNames
      : splitAuthorNames(item.author);
  const cleanId = String(item.cleanId || '');
  const lookupMap =
    authorIdMap instanceof Map ? authorIdMap : buildAuthorIdLookup(getAllBackendBooks());

  if (names.length <= 1) {
    return `
      <div class="book-author-name">${escapeBookHTML(item.author)}</div>
      <div class="book-author-id">${escapeBookHTML(item.authorId)}</div>
    `;
  }

  if (names.length === 2) {
    return names.map((n) => formatAuthorWithIdLine(n, lookupMap)).join('');
  }

  const firstTwoNames = names.slice(0, 2);
  const extraNames = names.slice(2);
  const isExpanded = Boolean(expandedAuthorsByBook[cleanId]);
  const safeIdAttr = escapeBookAttr(cleanId);

  const primaryTwoHTML = firstTwoNames.map((n) => formatAuthorWithIdLine(n, lookupMap)).join('');
  const extraItemsHTML = extraNames.map((n) => formatAuthorWithIdLine(n, lookupMap)).join('');

  return `
    ${primaryTwoHTML}
    <button
      type="button"
      class="book-authors-toggle-btn ${isExpanded ? 'expanded' : ''}"
      onclick="event.stopPropagation(); toggleBookAuthorsDropdown('${safeIdAttr}')"
      aria-expanded="${isExpanded}"
      title="${isExpanded ? 'Hide additional authors' : `Show ${extraNames.length} more author(s)`}"
    >${isExpanded ? '▴' : '...'}</button>
    ${
      isExpanded
        ? `<div class="book-authors-extra-dropdown" onclick="event.stopPropagation();">${extraItemsHTML}</div>`
        : ''
    }
  `;
}

window.toggleBookAuthorsDropdown = function (cleanId) {
  if (!cleanId) return;
  expandedAuthorsByBook[cleanId] = !expandedAuthorsByBook[cleanId];
  renderBooksSection();
};

function buildMultiAuthorField(listId, primaryInputId, initialAuthors = ['']) {
  const safeListId = escapeBookAttr(listId);
  const safePrimaryId = escapeBookAttr(primaryInputId);
  const names = splitAuthorNames(initialAuthors);
  const primaryVal = names[0] || '';
  const extraVals = names.slice(1);

  return `
    <div class="dev-field">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <label for="${safePrimaryId}" style="margin:0;">Author Full Name(s)</label>
        <button type="button" class="dev-btn" style="padding:4px 10px; font-size:0.78rem; font-weight:700; line-height:1.1;"
          onclick="addAuthorInputRow('${safeListId}')" title="Add another author">+</button>
      </div>
      <div id="${safeListId}" class="multi-author-list">
        <input type="text" id="${safePrimaryId}" required value="${escapeBookAttr(primaryVal)}"
          placeholder="e.g., Nick Joaquin">
        ${extraVals
          .map(
            (extraName) => `
              <div class="multi-author-extra-row">
                <input type="text" class="extra-author-input" value="${escapeBookAttr(extraName)}"
                  placeholder="Additional author full name">
                <button type="button" class="multi-author-remove-btn"
                  onclick="removeAuthorInputRow(this)" title="Remove author">×</button>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

window.addAuthorInputRow = function (listId) {
  const listEl = document.getElementById(listId);
  if (!listEl) return;
  const row = document.createElement('div');
  row.className = 'multi-author-extra-row';
  row.innerHTML = `
    <input type="text" class="extra-author-input" placeholder="Additional author full name">
    <button type="button" class="multi-author-remove-btn"
      onclick="removeAuthorInputRow(this)" title="Remove author">×</button>
  `;
  listEl.appendChild(row);
  const newInput = row.querySelector('input');
  if (newInput) newInput.focus();
};

window.removeAuthorInputRow = function (btnEl) {
  const row = btnEl && btnEl.closest ? btnEl.closest('.multi-author-extra-row') : null;
  if (row) row.remove();
};

function collectAuthorsFromField(listId, primaryInputId) {
  const primaryEl = document.getElementById(primaryInputId);
  const listEl = document.getElementById(listId);
  const collected = [];

  if (primaryEl) {
    collected.push(...splitAuthorNames(primaryEl.value));
  }
  if (listEl) {
    listEl.querySelectorAll('.extra-author-input').forEach((inp) => {
      collected.push(...splitAuthorNames(inp.value));
    });
  }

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

function fallbackParseChaptersFromTxt(rawText, fallbackTitle = 'Book') {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];
  const headingRegex = /^(?:chapter|episode|part|prologue|epilogue)\s+(?:\d+|[ivxlcdm]+)\b[^\n]*/gim;
  const matches = [];
  let m;
  while ((m = headingRegex.exec(normalized)) !== null) {
    matches.push({
      title: String(m[0] || '').trim(),
      index: m.index,
      endOfHeading: headingRegex.lastIndex
    });
  }
  if (matches.length === 0) {
    return [
      {
        number: 1,
        title: String(fallbackTitle || 'Full Text').trim() || 'Full Text',
        body: normalized
      }
    ];
  }
  return matches.map((match, idx) => {
    const nextStart = idx + 1 < matches.length ? matches[idx + 1].index : normalized.length;
    const body = normalized.slice(match.endOfHeading, nextStart).trim();
    return {
      number: idx + 1,
      title: match.title,
      body
    };
  });
}

function parseBookFileChapters(rawText, fallbackTitle = 'Book') {
  if (typeof window.parseDevTxtChapters === 'function') {
    try {
      const parsed = window.parseDevTxtChapters(rawText, fallbackTitle);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  return fallbackParseChaptersFromTxt(rawText, fallbackTitle);
}

function compressCoverImageFile(file, fallbackSrc = FALLBACK_BOOK_COVER) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(fallbackSrc);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve(fallbackSrc);
    reader.onload = (ev) => {
      const rawDataUrl = String((ev && ev.target && ev.target.result) || '');
      if (!rawDataUrl) {
        resolve(fallbackSrc);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const maxSide = 460;
          let w = img.width || 320;
          let h = img.height || 460;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.max(1, Math.round((h * maxSide) / w));
              w = maxSide;
            } else {
              w = Math.max(1, Math.round((w * maxSide) / h));
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
        } catch (e) {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function handleBookTxtFileInput(event, titleInputId, statusElId, existingBook = null) {
  const file = event && event.target && event.target.files && event.target.files[0];
  const statusEl = document.getElementById(statusElId);
  const titleEl = document.getElementById(titleInputId);
  const bookTitle =
    (titleEl && titleEl.value.trim()) || (existingBook && existingBook.title) || 'Book';
  if (!file) {
    if (typeof window.handleDevBookTxtFileChange === 'function') {
      window.handleDevBookTxtFileChange(event, titleInputId, statusElId);
    }
    return;
  }
  const text = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });
  const chapters = parseBookFileChapters(text, bookTitle);
  window.devPendingBookTxtData = {
    fileName: file.name,
    rawText: text,
    chapters
  };
  if (statusEl) {
    statusEl.style.color = '#7ee276';
    statusEl.textContent = `${file.name} (${chapters.length} ${chapters.length === 1 ? 'chapter' : 'chapters'})`;
  }
}

function parseBookIdNumber(book, fallbackIdx = 0) {
  if (!book) return fallbackIdx + 1;
  const rawBookId = String(book.bookId || '');
  const idMatch = rawBookId.match(/(\d+)/);
  if (idMatch) {
    const parsed = parseInt(idMatch[1], 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  const numField = parseInt(String(book.id || ''), 10);
  if (!isNaN(numField) && numField > 0) return numField;
  return fallbackIdx + 1;
}

function formatBookIdBadge(book, idx = 0) {
  const num = parseBookIdNumber(book, idx);
  return `BK-${String(num).padStart(3, '0')}`;
}

function getNextUploadSequenceNumber(books) {
  const list = Array.isArray(books) ? books : [];
  let maxSeq = 0;
  list.forEach((b, idx) => {
    const candidate = parseBookIdNumber(b, idx);
    if (!isNaN(candidate) && candidate > maxSeq) {
      maxSeq = candidate;
    }
  });
  return maxSeq + 1;
}

window.getNextGlobalBookId = function (booksOverride) {
  const list = Array.isArray(booksOverride) ? booksOverride : window.getAllBackendBooks();
  const nextIdNum = getNextUploadSequenceNumber(list);
  return {
    id: nextIdNum,
    bookId: `BK-${String(nextIdNum).padStart(3, '0')}`
  };
};

function getBookGenreList(book) {
  if (!book) return ['General'];
  const rawList = [];
  if (Array.isArray(book.genres)) rawList.push(...book.genres);
  if (Array.isArray(book.genre)) rawList.push(...book.genre);
  if (typeof book.genre === 'string') {
    rawList.push(...book.genre.split(',').map((s) => s.trim()));
  }
  if (typeof book.category === 'string') {
    rawList.push(...book.category.split(',').map((s) => s.trim()));
  }
  const cleaned = Array.from(
    new Set(rawList.map((g) => String(g || '').trim()).filter(Boolean))
  );
  return cleaned.length > 0 ? cleaned : ['General'];
}

function getSelectedGenresFromGroup(groupId, fallbackGenre = 'Uncategorized') {
  const groupEl = document.getElementById(groupId);
  if (!groupEl) return [fallbackGenre];
  const checked = Array.from(groupEl.querySelectorAll('input[type="checkbox"]:checked'))
    .map((cb) => String(cb.value || '').trim())
    .filter(Boolean);
  return Array.from(new Set(checked));
}

function extractAuthorIdNumber(authorId) {
  const m = String(authorId || '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

window.syncAndPruneAuthorsDirectory = function (booksList) {
  const books = Array.isArray(booksList) ? booksList : window.getAllBackendBooks();
  let existingAuthors = [];
  if (typeof getAuthors === 'function') {
    const res = getAuthors();
    if (Array.isArray(res)) existingAuthors = res;
  }
  if (existingAuthors.length === 0) {
    try {
      const raw =
        localStorage.getItem('haraya_authors_data') ||
        localStorage.getItem('haraya_authors') ||
        '[]';
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existingAuthors = parsed;
    } catch (e) {}
  }

  const sortedBooksAsc = [...books].sort((a, b) => parseBookIdNumber(a) - parseBookIdNumber(b));
  const booksByAuthor = new Map();
  sortedBooksAsc.forEach((b, idx) => {
    const authorNames = splitAuthorNames(b && b.author);
    const bid = formatBookIdBadge(b, idx);
    authorNames.forEach((cleanName) => {
      const key = cleanName.toLowerCase();
      if (!booksByAuthor.has(key)) {
        booksByAuthor.set(key, { displayName: cleanName, bookIds: [] });
      }
      const entry = booksByAuthor.get(key);
      if (!entry.bookIds.includes(bid)) entry.bookIds.push(bid);
    });
  });

  let maxAuthorNum = 0;
  existingAuthors.forEach((a) => {
    if (!a) return;
    const num = extractAuthorIdNumber(a.authorId || a.id);
    if (num > maxAuthorNum) maxAuthorNum = num;
  });

  const nextAuthors = [];
  const handledKeys = new Set();

  existingAuthors.forEach((a) => {
    if (!a) return;
    const full = String(a.fullName || a.name || `${a.firstName || ''} ${a.lastName || ''}`).trim();
    if (!full) return;
    const key = full.toLowerCase();
    if (handledKeys.has(key)) return;
    const bookGroup = booksByAuthor.get(key);
    if (!bookGroup || bookGroup.bookIds.length === 0) return;

    handledKeys.add(key);
    let authorId = String(a.authorId || '').trim();
    if (!authorId) {
      maxAuthorNum += 1;
      authorId = `AUTH-${String(maxAuthorNum).padStart(3, '0')}`;
    }
    const parts = bookGroup.displayName.split(/\s+/);
    nextAuthors.push({
      ...a,
      authorId,
      firstName: a.firstName || parts[0] || bookGroup.displayName,
      lastName: a.lastName !== undefined ? a.lastName : parts.slice(1).join(' '),
      fullName: bookGroup.displayName,
      name: bookGroup.displayName,
      books: bookGroup.bookIds
    });
  });

  booksByAuthor.forEach((bookGroup, key) => {
    if (handledKeys.has(key) || bookGroup.bookIds.length === 0) return;
    handledKeys.add(key);
    maxAuthorNum += 1;
    const authorId = `AUTH-${String(maxAuthorNum).padStart(3, '0')}`;
    const parts = bookGroup.displayName.split(/\s+/);
    nextAuthors.push({
      authorId,
      firstName: parts[0] || bookGroup.displayName,
      lastName: parts.slice(1).join(' '),
      fullName: bookGroup.displayName,
      name: bookGroup.displayName,
      books: bookGroup.bookIds,
      createdAt: new Date().toISOString()
    });
  });

  try {
    localStorage.setItem('haraya_authors_data', JSON.stringify(nextAuthors));
    localStorage.setItem('haraya_authors', JSON.stringify(nextAuthors));
  } catch (e) {}

  if (typeof saveAuthors === 'function') {
    Promise.resolve(saveAuthors(nextAuthors)).catch(() => {});
  }
  return nextAuthors;
};

function buildAuthorIdLookup(allBooks) {
  const map = new Map();
  const storedAuthors = typeof getAuthors === 'function' ? getAuthors() : [];
  let localAuthors = [];
  try {
    localAuthors = JSON.parse(
      localStorage.getItem('haraya_authors_data') || localStorage.getItem('haraya_authors') || '[]'
    );
    if (!Array.isArray(localAuthors)) localAuthors = [];
  } catch (e) {}

  const combined = [...(Array.isArray(storedAuthors) ? storedAuthors : []), ...localAuthors];
  combined.forEach((a, idx) => {
    const fullName = String(
      a && (a.fullName || a.name || `${a.firstName || ''} ${a.lastName || ''}`)
    ).trim();
    if (!fullName) return;
    const key = fullName.toLowerCase();
    if (!map.has(key)) {
      map.set(key, a.authorId || `AUTH-${String(idx + 1).padStart(3, '0')}`);
    }
  });

  const sortedAsc = [...(allBooks || [])].sort((a, b) => parseBookIdNumber(a) - parseBookIdNumber(b));
  sortedAsc.forEach((b) => {
    const names = splitAuthorNames(b && b.author);
    names.forEach((name) => {
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, `AUTH-${String(map.size + 1).padStart(3, '0')}`);
      }
    });
  });
  return map;
}

function resolveAuthorIdsForBook(authorString, authorIdMap, fallbackId) {
  const names = splitAuthorNames(authorString);
  if (!names.length) return fallbackId || 'AUTH-000';
  const ids = names.map((n) => authorIdMap.get(n.toLowerCase()) || fallbackId || 'AUTH-000');
  return Array.from(new Set(ids)).join(', ');
}

function resolveBackendPublishedYear(book) {
  if (!book) return 'N/A';
  const raw = String(book.published || book.publishedYear || book.year || '').trim();
  return raw || 'N/A';
}

function getBookTiers(book) {
  if (typeof window.normalizeBookPricingTiers === 'function') {
    return window.normalizeBookPricingTiers(book.pricing);
  }
  if (Array.isArray(book.pricing) && book.pricing.length > 0) {
    return book.pricing;
  }
  return DEFAULT_TIERS_LIST.map((t) => ({ ...t }));
}

function getAllAvailableGenres(allBooks) {
  const dbCategories = typeof getCategories === 'function' ? getCategories() : [];
  const bookGenres = (allBooks || [])
    .flatMap((b) => getBookGenreList(b))
    .filter((g) => g && g !== 'General');
  return Array.from(new Set([...dbCategories, ...bookGenres]));
}

function mergeBooksById(existingList, incomingList) {
  const map = new Map();
  const addBook = (b, idx) => {
    if (!b || typeof b !== 'object') return;
    const normalizedId = formatBookIdBadge(b, idx);
    const idNum = parseBookIdNumber(b, idx);
    const prev = map.get(normalizedId);
    map.set(
      normalizedId,
      Object.assign({}, prev || {}, b, {
        id: idNum,
        bookId: normalizedId
      })
    );
  };
  (Array.isArray(existingList) ? existingList : []).forEach(addBook);
  (Array.isArray(incomingList) ? incomingList : []).forEach(addBook);
  return Array.from(map.values()).sort((a, b) => parseBookIdNumber(a) - parseBookIdNumber(b));
}

window.getAllBackendBooks = function () {
  if (typeof window.getCatalog === 'function') {
    const fromCatalog = window.getCatalog();
    if (Array.isArray(fromCatalog)) {
      return mergeBooksById([], fromCatalog);
    }
  }
  let list = [];
  try {
    const raw = localStorage.getItem('haraya_catalog_data') ?? localStorage.getItem('haraya_books');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch (e) {}
  return mergeBooksById([], list);
};

function updateLocalCatalogMemoryAndCache(booksArray) {
  const lightList = (Array.isArray(booksArray) ? booksArray : []).map((b) =>
    typeof window.stripBookHeavyTextForCache === 'function'
      ? window.stripBookHeavyTextForCache(b)
      : b
  );
  window._HARAYA_MEMORY_CATALOG = lightList;
  try {
    localStorage.removeItem('haraya_books');
    localStorage.setItem('haraya_catalog_data', JSON.stringify(lightList));
  } catch (e) {}
  return lightList;
}

async function persistSingleBookBackend(bookRecord, fullBooksList) {
  let serverResult = { ok: false, error: 'Server unavailable' };
  if (typeof window.saveSingleBookToServer === 'function') {
    serverResult = await window.saveSingleBookToServer(bookRecord);
  } else {
    try {
      const apiBase = window.HARAYA_API_BASE || '';
      const res = await fetch(`${apiBase}/api/books/upsert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookRecord)
      });
      serverResult = { ok: res.ok, error: res.ok ? '' : `HTTP ${res.status}` };
    } catch (e) {
      serverResult = { ok: false, error: e.message || 'Network error' };
    }
  }

  updateLocalCatalogMemoryAndCache(fullBooksList);
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  return serverResult;
}

function showUploadNotice(message, isError = false) {
  const existing = document.getElementById('dev-upload-toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'dev-upload-toast';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 4000;
    background: ${isError ? 'rgba(54, 20, 20, 0.96)' : 'rgba(24, 46, 22, 0.96)'};
    border: 1.5px solid ${isError ? '#d9534f' : '#4bb543'};
    color: #f5f2eb;
    padding: 12px 18px;
    border-radius: 8px;
    font-family: 'Montserrat', sans-serif;
    font-size: 0.85rem;
    font-weight: 700;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.85);
  `;
  document.body.appendChild(toast);
  setTimeout(() => {
    if (toast && toast.parentNode) toast.remove();
  }, isError ? 6000 : 4000);
}

window.renderBooksSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view) return;

  const allBooks = getAllBackendBooks();
  const allGenres = getAllAvailableGenres(allBooks);
  const authorIdMap = buildAuthorIdLookup(allBooks);

  const preparedBooks = allBooks
    .map((b, origIdx) => {
      const bookIdNum = parseBookIdNumber(b, origIdx);
      const cleanId = formatBookIdBadge(b, origIdx);
      const pubYear = resolveBackendPublishedYear(b);
      const isAvailable = b.available !== false;
      const authorNames = splitAuthorNames(b && b.author);
      const authorName =
        authorNames.length > 0 ? authorNames.join(', ') : String((b && b.author) || 'Unknown').trim();
      const authorId = resolveAuthorIdsForBook(authorName, authorIdMap, b.authorId || 'AUTH-000');
      const genreList = getBookGenreList(b);
      return {
        book: b,
        bookIdNum,
        cleanId,
        pubYear,
        author: authorName,
        authorNames,
        authorId,
        genreList,
        genre: genreList.join(', '),
        isAvailable
      };
    })
    .sort((a, b) => {
      if (b.bookIdNum !== a.bookIdNum) return b.bookIdNum - a.bookIdNum;
      const aTime = Date.parse(a.book.uploadedAt || '') || 0;
      const bTime = Date.parse(b.book.uploadedAt || '') || 0;
      return bTime - aTime;
    });

  const uniqueAuthors = Array.from(
    new Set(preparedBooks.flatMap((item) => item.authorNames).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const uniqueYears = Array.from(
    new Set(
      preparedBooks
        .map((item) => item.pubYear)
        .filter((y) => y && y.toUpperCase() !== 'N/A')
    )
  ).sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0));

  const q = bookSearchQuery.trim().toLowerCase();
  const filtered = preparedBooks.filter((item) => {
    const b = item.book;
    if (
      selectedGenreFilter !== 'ALL' &&
      !item.genreList.some((g) => g.toLowerCase() === selectedGenreFilter.toLowerCase())
    ) {
      return false;
    }
    if (
      selectedAuthorFilter !== 'ALL' &&
      !item.authorNames.some((n) => n.toLowerCase() === selectedAuthorFilter.toLowerCase())
    ) {
      return false;
    }
    if (selectedYearFilter !== 'ALL' && item.pubYear !== selectedYearFilter) return false;
    if (selectedAgeFilter === 'GENERAL' && b.mature) return false;
    if (selectedAgeFilter === 'MATURE' && !b.mature) return false;
    if (selectedStatusFilter === 'AVAILABLE' && !item.isAvailable) return false;
    if (selectedStatusFilter === 'UNAVAILABLE' && item.isAvailable) return false;
    if (!q) return true;
    return (
      item.cleanId.toLowerCase().includes(q) ||
      String(b.title || '').toLowerCase().includes(q) ||
      item.genre.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q) ||
      item.authorId.toLowerCase().includes(q) ||
      item.pubYear.toLowerCase().includes(q)
    );
  });

  const hasActiveFilters =
    selectedGenreFilter !== 'ALL' ||
    selectedAuthorFilter !== 'ALL' ||
    selectedYearFilter !== 'ALL' ||
    selectedAgeFilter !== 'ALL' ||
    selectedStatusFilter !== 'ALL' ||
    q.length > 0;

  view.innerHTML = `
    <div class="dev-panel books-panel-wide">
      <div class="dev-search-box">
        <input type="text" id="dev-book-search" class="dev-search-input"
          placeholder="Search by Book ID, Title Book, Genre, Author, Author ID, or Published Year..."
          value="${escapeBookAttr(bookSearchQuery)}">
        <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
      </div>

      <div class="dev-toolbar">
        <div class="dev-panel-title">Book Collection Database</div>
        <div class="dev-toolbar-actions">
          <select class="dev-select" onchange="setBackendGenreFilter(this.value)" title="Filter by Genre">
            <option value="ALL" ${selectedGenreFilter === 'ALL' ? 'selected' : ''}>All Genres</option>
            ${allGenres
              .map(
                (g) =>
                  `<option value="${escapeBookAttr(g)}" ${
                    selectedGenreFilter === g ? 'selected' : ''
                  }>${escapeBookHTML(g)}</option>`
              )
              .join('')}
          </select>

          <select class="dev-select" onchange="setBackendAuthorFilter(this.value)" title="Filter by Author">
            <option value="ALL" ${selectedAuthorFilter === 'ALL' ? 'selected' : ''}>All Authors</option>
            ${uniqueAuthors
              .map(
                (a) =>
                  `<option value="${escapeBookAttr(a)}" ${
                    selectedAuthorFilter === a ? 'selected' : ''
                  }>${escapeBookHTML(a)}</option>`
              )
              .join('')}
          </select>

          <select class="dev-select" onchange="setBackendYearFilter(this.value)" title="Filter by Published Year">
            <option value="ALL" ${selectedYearFilter === 'ALL' ? 'selected' : ''}>All Years</option>
            ${uniqueYears
              .map(
                (y) =>
                  `<option value="${escapeBookAttr(y)}" ${
                    selectedYearFilter === y ? 'selected' : ''
                  }>${escapeBookHTML(y)}</option>`
              )
              .join('')}
          </select>

          <select class="dev-select" onchange="setBackendAgeFilter(this.value)" title="Filter by Target Audience">
            <option value="ALL" ${selectedAgeFilter === 'ALL' ? 'selected' : ''}>All Audiences</option>
            <option value="GENERAL" ${selectedAgeFilter === 'GENERAL' ? 'selected' : ''}>All Age</option>
            <option value="MATURE" ${selectedAgeFilter === 'MATURE' ? 'selected' : ''}>18+</option>
          </select>

          <select class="dev-select" onchange="setBackendStatusFilter(this.value)" title="Filter by Status">
            <option value="ALL" ${selectedStatusFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
            <option value="AVAILABLE" ${selectedStatusFilter === 'AVAILABLE' ? 'selected' : ''}>Available</option>
            <option value="UNAVAILABLE" ${selectedStatusFilter === 'UNAVAILABLE' ? 'selected' : ''}>Unavailable</option>
          </select>

          ${
            hasActiveFilters
              ? `<button type="button" class="dev-btn" onclick="resetBackendBookFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
              : ''
          }
        </div>
      </div>

      <div class="dev-table-wrap">
        <table class="dev-table books-collection-table">
          <thead>
            <tr>
              <th class="col-book-id">Book<br>ID</th>
              <th class="col-book-title">Title Book</th>
              <th class="col-book-genre">Genre</th>
              <th class="col-book-author">Author</th>
              <th class="col-book-year">Published<br>Year</th>
              <th class="col-book-price">Price</th>
              <th class="col-book-audience">Target<br>Audience</th>
              <th class="col-book-status">Status</th>
              <th class="col-book-edit" aria-label="Edit"></th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? `<tr><td colspan="9" style="text-align:center; padding:30px; color:var(--text-muted);">${
                    allBooks.length === 0
                      ? 'No books uploaded yet.'
                      : 'No books matched your active filters.'
                  }${
                    hasActiveFilters
                      ? ' <button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetBackendBookFilters()">Reset Filters</button>'
                      : ''
                  }</td></tr>`
                : filtered
                    .map((item) => {
                      const b = item.book;
                      const cleanId = item.cleanId;
                      const tiers = getBookTiers(b);
                      const tierIdx = selectedTierPreviewByBook[cleanId] || 0;
                      const activeTier = tiers[tierIdx] || tiers[0];
                      return `
                        <tr>
                          <td class="col-book-id"><span class="id-code-pill">${escapeBookHTML(cleanId)}</span></td>
                          <td class="col-book-title">
                            <div class="book-title-cell-wrap">
                              <img src="${escapeBookAttr(b.cover || FALLBACK_BOOK_COVER)}" alt="${escapeBookAttr(b.title)}"
                                style="width:36px; height:50px; object-fit:cover; border-radius:4px; border:1px solid var(--border-brown); flex-shrink:0;"
                                onerror="this.src='${FALLBACK_BOOK_COVER}'">
                              <div class="book-title-cell-text">${escapeBookHTML(b.title)}</div>
                            </div>
                          </td>
                          <td class="col-book-genre">${escapeBookHTML(item.genre)}</td>
                          <td class="col-book-author">
                            ${renderAuthorCellHTML(item, authorIdMap)}
                          </td>
                          <td class="col-book-year">${escapeBookHTML(item.pubYear)}</td>
                          <td class="col-book-price">
                            <div style="display:inline-flex; align-items:center; justify-content:center; gap:6px; white-space:nowrap;">
                              <select class="dev-select price-tier-select-compact" onchange="changeBookTierPreview('${escapeBookAttr(cleanId)}', this.value)">
                                ${tiers
                                  .map(
                                    (t, tIndex) =>
                                      `<option value="${tIndex}" ${
                                        tIndex === tierIdx ? 'selected' : ''
                                      }>${escapeBookHTML(t.duration)}</option>`
                                  )
                                  .join('')}
                              </select>
                              <span class="price-text-cream">₱${Number(activeTier.price).toFixed(2)}</span>
                            </div>
                          </td>
                          <td class="col-book-audience">
                            <select class="inline-status-select audience-select ${b.mature ? 'err' : 'ok'}"
                              onchange="setBookTargetAudience('${escapeBookAttr(cleanId)}', this.value)">
                              <option value="false" ${!b.mature ? 'selected' : ''}>All Age</option>
                              <option value="true" ${b.mature ? 'selected' : ''}>18+</option>
                            </select>
                          </td>
                          <td class="col-book-status">
                            <select class="inline-status-select availability-select ${item.isAvailable ? 'ok' : 'err'}"
                              onchange="setBookAvailabilityStatus('${escapeBookAttr(cleanId)}', this.value)">
                              <option value="true" ${item.isAvailable ? 'selected' : ''}>Available</option>
                              <option value="false" ${!item.isAvailable ? 'selected' : ''}>Unavailable</option>
                            </select>
                          </td>
                          <td class="col-book-edit">
                            <button type="button" class="book-edit-icon-btn"
                              onclick="openEditBookModal('${escapeBookAttr(cleanId)}')" title="Edit Book Information">✎</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  const searchInput = document.getElementById('dev-book-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      bookSearchQuery = e.target.value;
      renderBooksSection();
      const el = document.getElementById('dev-book-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }
};

window.setBackendGenreFilter = function (genre) {
  selectedGenreFilter = genre;
  renderBooksSection();
};
window.setBackendAuthorFilter = function (author) {
  selectedAuthorFilter = author;
  renderBooksSection();
};
window.setBackendYearFilter = function (year) {
  selectedYearFilter = year;
  renderBooksSection();
};
window.setBackendAgeFilter = function (ageFilter) {
  selectedAgeFilter = ageFilter;
  renderBooksSection();
};
window.setBackendStatusFilter = function (statusFilter) {
  selectedStatusFilter = statusFilter;
  renderBooksSection();
};
window.resetBackendBookFilters = function () {
  bookSearchQuery = '';
  selectedGenreFilter = 'ALL';
  selectedAuthorFilter = 'ALL';
  selectedYearFilter = 'ALL';
  selectedAgeFilter = 'ALL';
  selectedStatusFilter = 'ALL';
  renderBooksSection();
};

window.changeBookTierPreview = function (cleanId, tierIdx) {
  selectedTierPreviewByBook[cleanId] = parseInt(tierIdx, 10) || 0;
  renderBooksSection();
};

window.setBookTargetAudience = async function (cleanId, isMatureVal) {
  const isMature = String(isMatureVal) === 'true';
  const books = getAllBackendBooks();
  let matchedBook = null;
  books.forEach((b, idx) => {
    if (formatBookIdBadge(b, idx) === cleanId) {
      b.mature = isMature;
      matchedBook = b;
    }
  });
  if (matchedBook) {
    const res = await persistSingleBookBackend(matchedBook, books);
    if (!res.ok) showUploadNotice(`Warning: Audience update did not sync (${res.error}).`, true);
  }
  if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
};

window.setBookAvailabilityStatus = async function (cleanId, isAvailableVal) {
  const isAvailable = String(isAvailableVal) === 'true';
  const books = getAllBackendBooks();
  let matchedBook = null;
  books.forEach((b, idx) => {
    if (formatBookIdBadge(b, idx) === cleanId) {
      b.available = isAvailable;
      if (isAvailable) {
        delete b.unavailableReason;
        delete b.unavailableAt;
      } else {
        b.unavailableReason = b.unavailableReason || 'BACKEND_UNAVAILABLE';
        b.unavailableAt = new Date().toISOString();
      }
      matchedBook = b;
    }
  });

  if (matchedBook) {
    const res = await persistSingleBookBackend(matchedBook, books);
    if (!res.ok) showUploadNotice(`Warning: Status update did not sync (${res.error}).`, true);

    try {
      const rawSubs =
        localStorage.getItem('haraya_book_submissions_v1') ||
        localStorage.getItem('haraya_book_submissions') ||
        '[]';
      const subs = JSON.parse(rawSubs);
      if (Array.isArray(subs)) {
        const pubIdUpper = String(matchedBook.publishedBookId || cleanId).trim().toUpperCase();
        const subIdUpper = String(matchedBook.submissionId || '').trim().toUpperCase();
        const titleLower = String(matchedBook.title || '').trim().toLowerCase();
        let subChanged = false;
        const nextSubs = subs.map((s) => {
          if (!s) return s;
          const sPub = String(s.publishedBookId || '').trim().toUpperCase();
          const sId = String(s.submissionId || '').trim().toUpperCase();
          const sTitle = String(s.title || '').trim().toLowerCase();
          const isMatch =
            (subIdUpper && sId === subIdUpper) ||
            (pubIdUpper && sPub === pubIdUpper) ||
            (String(matchedBook.uploadedBy || '').toLowerCase() === 'customer' &&
              titleLower &&
              sTitle === titleLower);
          if (!isMatch) return s;
          const stLower = String(s.status || '').toLowerCase();
          if (!isAvailable && stLower === 'approved') {
            subChanged = true;
            return {
              ...s,
              status: 'Deleted',
              deletedByCustomer: true,
              deletedAt: Date.now(),
              updatedAt: Date.now()
            };
          }
          if (isAvailable && stLower === 'deleted') {
            subChanged = true;
            return {
              ...s,
              status: 'Approved',
              deletedByCustomer: false,
              updatedAt: Date.now()
            };
          }
          return s;
        });

        if (subChanged) {
          localStorage.setItem('haraya_book_submissions_v1', JSON.stringify(nextSubs));
          localStorage.setItem('haraya_book_submissions', JSON.stringify(nextSubs));
          if (typeof window.saveBookSubmissions === 'function') {
            await window.saveBookSubmissions(nextSubs);
          }
        }
      }
    } catch (e) {}
  }

  if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
};

function buildGenreFieldWithInlineCategory(groupId, genres, selectedGenres = []) {
  const safeGroupId = escapeBookAttr(groupId);
  const selectedLower = Array.isArray(selectedGenres)
    ? selectedGenres.map((g) => String(g || '').trim().toLowerCase()).filter(Boolean)
    : [];
  const defaultChecked =
    selectedLower.length === 0 && genres.length > 0
      ? [String(genres[0]).toLowerCase()]
      : selectedLower;

  return `
    <div class="dev-field">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <label style="margin:0;">Genre / Category (Select one or more)</label>
        <button type="button" class="dev-btn" style="padding:4px 9px; font-size:0.72rem;"
          onclick="toggleInlineCategoryInput('${safeGroupId}')">+ Category</button>
      </div>
      <div id="${safeGroupId}" class="genre-checkbox-grid">
        ${
          genres.length === 0
            ? `<div class="genre-empty-msg" style="grid-column:1 / -1; font-size:0.78rem; color:var(--text-muted); padding:4px 2px;">No categories yet. Click <strong>+ Category</strong> to add one.</div>`
            : genres
                .map((g, i) => {
                  const gLower = String(g).toLowerCase();
                  const isChecked = defaultChecked.includes(gLower);
                  const cbId = `${safeGroupId}-cb-${i}`;
                  return `
                    <label class="genre-checkbox-item" for="${escapeBookAttr(cbId)}">
                      <input type="checkbox" id="${escapeBookAttr(cbId)}" name="${safeGroupId}-genre"
                        value="${escapeBookAttr(g)}" ${isChecked ? 'checked' : ''}>
                      <span>${escapeBookHTML(g)}</span>
                    </label>
                  `;
                })
                .join('')
        }
      </div>
      <div id="inline-cat-wrap-${safeGroupId}" style="display:none; margin-top:8px; gap:8px; align-items:center;">
        <input type="text" id="inline-cat-input-${safeGroupId}" placeholder="New genre (e.g., Sci-Fi, Biography)" style="flex:1;"
          onkeydown="if (event.key === 'Enter') { event.preventDefault(); addInlineCategory('${safeGroupId}'); }">
        <button type="button" class="dev-btn primary" onclick="addInlineCategory('${safeGroupId}')">Add</button>
        <button type="button" class="dev-btn" onclick="toggleInlineCategoryInput('${safeGroupId}', false)">Cancel</button>
      </div>
      <div id="inline-cat-msg-${safeGroupId}" style="font-size:0.74rem; margin-top:4px; min-height:14px;"></div>
    </div>
  `;
}

window.toggleInlineCategoryInput = function (groupId, forceState) {
  const wrap = document.getElementById(`inline-cat-wrap-${groupId}`);
  const inp = document.getElementById(`inline-cat-input-${groupId}`);
  const msg = document.getElementById(`inline-cat-msg-${groupId}`);
  if (!wrap) return;
  const isVisible = wrap.style.display === 'flex';
  const nextVisible = typeof forceState === 'boolean' ? forceState : !isVisible;
  wrap.style.display = nextVisible ? 'flex' : 'none';
  if (msg) msg.innerText = '';
  if (nextVisible && inp) {
    inp.value = '';
    inp.focus();
  }
};

window.addInlineCategory = async function (groupId) {
  const groupEl = document.getElementById(groupId);
  const inp = document.getElementById(`inline-cat-input-${groupId}`);
  const msg = document.getElementById(`inline-cat-msg-${groupId}`);
  if (!groupEl || !inp) return;
  const val = inp.value.trim();
  if (!val) {
    if (msg) {
      msg.style.color = 'var(--status-err)';
      msg.innerText = 'Please enter a category name.';
    }
    inp.focus();
    return;
  }

  const current = typeof getCategories === 'function' ? getCategories() : [];
  if (!current.some((c) => c.toLowerCase() === val.toLowerCase())) {
    current.push(val);
    if (typeof saveCategories === 'function') {
      Promise.resolve(saveCategories(current)).catch(() => {});
    }
  }

  let matchedCb = Array.from(groupEl.querySelectorAll('input[type="checkbox"]')).find(
    (cb) => String(cb.value).toLowerCase() === val.toLowerCase()
  );
  if (!matchedCb) {
    const idx = groupEl.querySelectorAll('input[type="checkbox"]').length;
    const cbId = `${groupId}-cb-${idx}`;
    const labelEl = document.createElement('label');
    labelEl.className = 'genre-checkbox-item';
    labelEl.setAttribute('for', cbId);

    const cbEl = document.createElement('input');
    cbEl.type = 'checkbox';
    cbEl.id = cbId;
    cbEl.name = `${groupId}-genre`;
    cbEl.value = val;
    cbEl.checked = true;

    const spanEl = document.createElement('span');
    spanEl.textContent = val;

    labelEl.appendChild(cbEl);
    labelEl.appendChild(spanEl);

    const emptyMsg = groupEl.querySelector('.genre-empty-msg');
    if (emptyMsg) emptyMsg.remove();
    groupEl.appendChild(labelEl);
    matchedCb = cbEl;
  } else {
    matchedCb.checked = true;
  }

  window.toggleInlineCategoryInput(groupId, false);
  if (msg) {
    msg.style.color = '#7ee276';
    msg.innerText = `Category "${matchedCb.value}" added and checked.`;
  }
};

window.handleEditCoverPreview = function (event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (!file) return;
  const statusEl = document.getElementById('edit-book-cover-status');
  const imgEl = document.getElementById('edit-book-cover-preview');
  if (statusEl) {
    statusEl.style.color = '#7ee276';
    statusEl.textContent = file.name;
  }
  if (imgEl) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev && ev.target && ev.target.result) imgEl.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }
};

window.openEditBookModal = function (cleanId) {
  window.devPendingBookTxtData = null;
  const allBooks = getAllBackendBooks();
  const bookIndex = allBooks.findIndex((b, idx) => formatBookIdBadge(b, idx) === cleanId);
  if (bookIndex === -1) return;

  const b = allBooks[bookIndex];
  const genres = getAllAvailableGenres(allBooks);
  const currentGenres = getBookGenreList(b);
  const currentYear = resolveBackendPublishedYear(b);
  const tiers = getBookTiers(b);
  const getTierPrice = (d, fallback) => {
    const found = tiers.find((t) => Number(t.days) === d);
    return found ? Number(found.price) : fallback;
  };
  const isAvailable = b.available !== false;
  const existingChaptersCount = Array.isArray(b.chapters)
    ? b.chapters.length
    : Number(b.chapterCount) || 0;
  const hasStoredTxt =
    Boolean(b.bookFileName) ||
    existingChaptersCount > 0 ||
    Boolean(b.hasTxtContent) ||
    Boolean(b.txtContent || b.fullText);
  const storedFileDisplay =
    b.bookFileName || (existingChaptersCount > 0 || b.hasTxtContent ? 'Stored Book Text' : '');
  const hasCustomCover = Boolean(b.cover && b.cover !== FALLBACK_BOOK_COVER);
  const coverLabelDisplay =
    b.coverFileName || (hasCustomCover ? 'Saved cover image' : 'No cover uploaded');

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Edit Book Information (${escapeBookHTML(cleanId)})</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form class="book-modal-wide-form" onsubmit="submitEditedBook(event, '${escapeBookAttr(cleanId)}')">
      <div class="dev-form-grid">
        <div class="dev-field">
          <label for="edit-book-title">Title Book</label>
          <input type="text" id="edit-book-title" required value="${escapeBookAttr(b.title || '')}">
        </div>
        ${buildMultiAuthorField('edit-book-author-list', 'edit-book-author', b.author || '')}
      </div>

      <div class="dev-form-grid">
        ${buildGenreFieldWithInlineCategory('edit-book-genre-group', genres, currentGenres)}
        <div class="dev-field">
          <label for="edit-book-published">Published Year</label>
          <input type="text" id="edit-book-published" value="${escapeBookAttr(currentYear === 'N/A' ? '' : currentYear)}" placeholder="e.g., 1972">
        </div>
      </div>

      <div class="dev-form-grid">
        <div class="dev-field">
          <label for="edit-book-mature">Target Audience</label>
          <select id="edit-book-mature">
            <option value="false" ${!b.mature ? 'selected' : ''}>All Age</option>
            <option value="true" ${b.mature ? 'selected' : ''}>18+</option>
          </select>
        </div>
        <div class="dev-field">
          <label for="edit-book-available">Status (Frontend Visibility)</label>
          <select id="edit-book-available">
            <option value="true" ${isAvailable ? 'selected' : ''}>Available (Shown on Frontend)</option>
            <option value="false" ${!isAvailable ? 'selected' : ''}>Unavailable (Hidden on Frontend)</option>
          </select>
        </div>
      </div>

      <div class="book-media-split-grid">
        <div class="dev-field">
          <label>Book File (.txt)</label>
          <input type="file" id="edit-book-txt-file" accept=".txt" style="display:none;"
            onchange="handleBookTxtFileInput(event, 'edit-book-title', 'edit-book-txt-status')">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; background:rgba(24,20,17,0.96); border:1px solid var(--border-brown); border-radius:6px;">
            <span id="edit-book-txt-status" style="font-size:0.78rem; color:${hasStoredTxt ? '#7ee276' : 'var(--text-muted)'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${escapeBookHTML(
                hasStoredTxt
                  ? `${storedFileDisplay}${
                      existingChaptersCount > 0
                        ? ` (${existingChaptersCount} ${existingChaptersCount === 1 ? 'chapter' : 'chapters'})`
                        : ''
                    }`
                  : 'No .txt file attached'
              )}
            </span>
            <button type="button" class="dev-btn" style="padding:4px 10px; font-size:0.74rem; flex-shrink:0;"
              onclick="document.getElementById('edit-book-txt-file').click()">
              ${hasStoredTxt ? 'Replace .txt' : 'Choose .txt'}
            </button>
          </div>
        </div>

        <div class="dev-field">
          <label>Cover Photo File</label>
          <input type="file" id="edit-book-cover-file" accept="image/*" style="display:none;"
            onchange="handleEditCoverPreview(event)">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:6px 10px; background:rgba(24,20,17,0.96); border:1px solid var(--border-brown); border-radius:6px;">
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
              <img id="edit-book-cover-preview" src="${escapeBookAttr(b.cover || FALLBACK_BOOK_COVER)}" alt="Cover Preview"
                style="width:32px; height:44px; object-fit:cover; border-radius:4px; border:1px solid var(--border-brown); flex-shrink:0;">
              <span id="edit-book-cover-status" style="font-size:0.78rem; color:${hasCustomCover ? '#7ee276' : 'var(--text-muted)'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${escapeBookHTML(coverLabelDisplay)}
              </span>
            </div>
            <button type="button" class="dev-btn" style="padding:4px 10px; font-size:0.74rem; flex-shrink:0;"
              onclick="document.getElementById('edit-book-cover-file').click()">
              ${hasCustomCover ? 'Replace' : 'Choose Image'}
            </button>
          </div>
        </div>
      </div>

      <div class="dev-field">
        <label>Rental Pricing Tiers (₱)</label>
        <div style="display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:10px; width:100%;">
          <div><label style="font-size:0.7rem;">7 Days</label><input type="number" id="edit-price-7d" value="${getTierPrice(7, 85)}" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">15 Days</label><input type="number" id="edit-price-15d" value="${getTierPrice(15, 150)}" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">30 Days</label><input type="number" id="edit-price-30d" value="${getTierPrice(30, 250)}" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">60 Days</label><input type="number" id="edit-price-60d" value="${getTierPrice(60, 450)}" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">90 Days</label><input type="number" id="edit-price-90d" value="${getTierPrice(90, 600)}" min="1" step="0.01" required style="width:100%;"></div>
        </div>
      </div>

      <div class="dev-field">
        <label for="edit-book-desc">Book Description</label>
        <textarea id="edit-book-desc" rows="3" required placeholder="Brief summary of the book...">${escapeBookHTML(b.desc || '')}</textarea>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
        <button type="submit" class="dev-btn primary">Save Changes</button>
      </div>
    </form>
  `);
};

window.submitEditedBook = async function (event, cleanId) {
  event.preventDefault();
  const books = getAllBackendBooks();
  const targetIdx = books.findIndex((b, idx) => formatBookIdBadge(b, idx) === cleanId);
  if (targetIdx === -1) return;

  const existing = books[targetIdx];
  const title = document.getElementById('edit-book-title').value.trim();
  const authorList = collectAuthorsFromField('edit-book-author-list', 'edit-book-author');
  const author = authorList.join(', ');
  const chosenGenres = getSelectedGenresFromGroup('edit-book-genre-group');
  const genreList = chosenGenres.length > 0 ? chosenGenres : ['Uncategorized'];
  const genre = genreList.join(', ');
  const published = document.getElementById('edit-book-published').value.trim() || 'N/A';
  const mature = document.getElementById('edit-book-mature').value === 'true';
  const available = document.getElementById('edit-book-available').value === 'true';
  const desc = document.getElementById('edit-book-desc').value.trim();
  const fileInput = document.getElementById('edit-book-cover-file');
  const txtInput = document.getElementById('edit-book-txt-file');

  const finalCover =
    fileInput && fileInput.files && fileInput.files[0]
      ? await compressCoverImageFile(fileInput.files[0], existing.cover || FALLBACK_BOOK_COVER)
      : existing.cover || FALLBACK_BOOK_COVER;
  const coverFileName =
    fileInput && fileInput.files && fileInput.files[0]
      ? fileInput.files[0].name
      : existing.coverFileName || '';

  let bookFileName = existing.bookFileName || '';
  let newChapters = null;

  if (txtInput && txtInput.files && txtInput.files[0]) {
    const f = txtInput.files[0];
    const raw =
      window.devPendingBookTxtData && window.devPendingBookTxtData.fileName === f.name
        ? window.devPendingBookTxtData.rawText
        : await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsText(f);
          });
    bookFileName = f.name;
    newChapters = parseBookFileChapters(raw, title);
  } else if (window.devPendingBookTxtData && window.devPendingBookTxtData.rawText) {
    bookFileName = window.devPendingBookTxtData.fileName || bookFileName;
    newChapters =
      Array.isArray(window.devPendingBookTxtData.chapters) &&
      window.devPendingBookTxtData.chapters.length > 0
        ? window.devPendingBookTxtData.chapters
        : parseBookFileChapters(window.devPendingBookTxtData.rawText, title);
  }

  const pricing = [
    { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('edit-price-7d').value) || 85 },
    { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('edit-price-15d').value) || 150 },
    { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('edit-price-30d').value) || 250 },
    { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('edit-price-60d').value) || 450 },
    { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('edit-price-90d').value) || 600 }
  ];

  if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
    const cats = getCategories();
    let catChanged = false;
    genreList.forEach((g) => {
      if (!cats.some((c) => String(c).toLowerCase() === g.toLowerCase())) {
        cats.push(g);
        catChanged = true;
      }
    });
    if (catChanged) Promise.resolve(saveCategories(cats)).catch(() => {});
  }

  const uploadedBy =
    existing.uploadedBy ||
    (existing.submittedByUsername || existing.submissionId ? 'customer' : 'developer');

  const updatedRecord = {
    ...existing,
    title,
    author,
    authors: authorList,
    genre,
    genres: genreList,
    category: genre,
    published,
    publishedYear: published,
    mature,
    available,
    uploadedBy,
    cover: finalCover,
    coverFileName,
    desc,
    pricing,
    bookFileName
  };

  if (newChapters !== null) {
    updatedRecord.chapters = newChapters;
    updatedRecord.chapterCount = newChapters.length;
    updatedRecord.hasTxtContent = newChapters.length > 0;
  }

  if (available) {
    delete updatedRecord.unavailableReason;
    delete updatedRecord.unavailableAt;
  }

  books[targetIdx] = updatedRecord;
  const syncedAuthors = window.syncAndPruneAuthorsDirectory(books);
  const authorIdMap = buildAuthorIdLookup(books);
  updatedRecord.authorId = resolveAuthorIdsForBook(
    author,
    authorIdMap,
    syncedAuthors[0] ? syncedAuthors[0].authorId : 'AUTH-000'
  );

  window.devPendingBookTxtData = null;
  const saveRes = await persistSingleBookBackend(updatedRecord, books);

  if (typeof closeDevModal === 'function') closeDevModal();
  if (typeof renderBooksSection === 'function') {
    renderBooksSection();
  } else if (typeof renderActiveDevTab === 'function') {
    renderActiveDevTab();
  }

  if (saveRes.ok) {
    showUploadNotice(`Saved changes for "${title}" (${cleanId}) to server.`);
  } else {
    showUploadNotice(
      `Saved locally, but server sync failed for "${title}": ${saveRes.error}`,
      true
    );
  }
};

window.openUploadBookModal = function () {
  window.devPendingBookTxtData = null;
  const allBooks = getAllBackendBooks();
  const genres = getAllAvailableGenres(allBooks);
  const { bookId: nextBookId } = window.getNextGlobalBookId(allBooks);

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Upload New Book (${nextBookId})</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form class="book-modal-wide-form" onsubmit="submitNewUploadedBook(event)">
      <div class="dev-form-grid">
        <div class="dev-field">
          <label for="new-book-title">Title Book</label>
          <input type="text" id="new-book-title" required placeholder="Enter book title">
        </div>
        ${buildMultiAuthorField('new-book-author-list', 'new-book-author', [''])}
      </div>

      <div class="dev-form-grid">
        ${buildGenreFieldWithInlineCategory('new-book-genre-group', genres)}
        <div class="dev-field">
          <label for="new-book-published">Published Year</label>
          <input type="text" id="new-book-published" placeholder="e.g., 1972">
        </div>
      </div>

      <div class="book-media-split-grid">
        <div class="dev-field">
          <label>Book File (.txt)</label>
          <input type="file" id="new-book-txt-file" accept=".txt"
            onchange="handleBookTxtFileInput(event, 'new-book-title', 'new-book-txt-status')">
          <div id="new-book-txt-status" style="font-size:0.74rem; color:var(--text-muted); margin-top:4px;">Select a .txt file to parse chapters.</div>
        </div>
        <div class="dev-field">
          <label>Upload Cover Photo File</label>
          <input type="file" id="new-book-cover-file" accept="image/*">
          <div style="font-size:0.74rem; color:var(--text-muted); margin-top:4px;">Optional cover image file (defaults if none selected).</div>
        </div>
      </div>

      <div class="dev-field">
        <label>Rental Pricing Tiers (₱)</label>
        <div style="display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:10px; width:100%;">
          <div><label style="font-size:0.7rem;">7 Days</label><input type="number" id="price-7d" value="85" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">15 Days</label><input type="number" id="price-15d" value="150" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">30 Days</label><input type="number" id="price-30d" value="250" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">60 Days</label><input type="number" id="price-60d" value="450" min="1" step="0.01" required style="width:100%;"></div>
          <div><label style="font-size:0.7rem;">90 Days</label><input type="number" id="price-90d" value="600" min="1" step="0.01" required style="width:100%;"></div>
        </div>
      </div>

      <div class="dev-field">
        <label for="new-book-mature">Target Audience</label>
        <select id="new-book-mature">
          <option value="false">All Age (General Patronage)</option>
          <option value="true">18+ (Adults Only)</option>
        </select>
      </div>

      <div class="dev-field">
        <label for="new-book-desc">Book Description</label>
        <textarea id="new-book-desc" rows="3" required placeholder="Brief summary of the book..."></textarea>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
        <button type="submit" class="dev-btn primary">Upload & Save Book</button>
      </div>
    </form>
  `);
};

window.submitNewUploadedBook = async function (event) {
  event.preventDefault();
  const books = getAllBackendBooks();
  const title = document.getElementById('new-book-title').value.trim();
  const authorList = collectAuthorsFromField('new-book-author-list', 'new-book-author');
  const author = authorList.join(', ');
  const chosenGenres = getSelectedGenresFromGroup('new-book-genre-group');
  const genreList = chosenGenres.length > 0 ? chosenGenres : ['Uncategorized'];
  const genre = genreList.join(', ');
  const published = document.getElementById('new-book-published').value.trim() || 'N/A';
  const mature = document.getElementById('new-book-mature').value === 'true';
  const desc = document.getElementById('new-book-desc').value.trim();
  const fileInput = document.getElementById('new-book-cover-file');
  const txtInput = document.getElementById('new-book-txt-file');

  if (!title || !author || !desc) return;

  const finalCover =
    fileInput && fileInput.files && fileInput.files[0]
      ? await compressCoverImageFile(fileInput.files[0], FALLBACK_BOOK_COVER)
      : FALLBACK_BOOK_COVER;
  const coverFileName =
    fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0].name : '';

  let bookFileName = '';
  let chapters = [];

  if (txtInput && txtInput.files && txtInput.files[0]) {
    const f = txtInput.files[0];
    const raw =
      window.devPendingBookTxtData && window.devPendingBookTxtData.fileName === f.name
        ? window.devPendingBookTxtData.rawText
        : await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsText(f);
          });
    bookFileName = f.name;
    chapters = parseBookFileChapters(raw, title);
  } else if (window.devPendingBookTxtData && window.devPendingBookTxtData.rawText) {
    bookFileName = window.devPendingBookTxtData.fileName || '';
    chapters =
      Array.isArray(window.devPendingBookTxtData.chapters) &&
      window.devPendingBookTxtData.chapters.length > 0
        ? window.devPendingBookTxtData.chapters
        : parseBookFileChapters(window.devPendingBookTxtData.rawText, title);
  }

  const { id: nextIdNum, bookId: nextBookId } = window.getNextGlobalBookId(books);
  const pricing = [
    { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('price-7d').value) || 85 },
    { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('price-15d').value) || 150 },
    { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('price-30d').value) || 250 },
    { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('price-60d').value) || 450 },
    { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('price-90d').value) || 600 }
  ];

  if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
    const cats = getCategories();
    let catChanged = false;
    genreList.forEach((g) => {
      if (!cats.some((c) => String(c).toLowerCase() === g.toLowerCase())) {
        cats.push(g);
        catChanged = true;
      }
    });
    if (catChanged) Promise.resolve(saveCategories(cats)).catch(() => {});
  }

  const newBookRecord = {
    id: nextIdNum,
    bookId: nextBookId,
    title,
    author,
    authors: authorList,
    authorId: '',
    genre,
    genres: genreList,
    category: genre,
    published,
    publishedYear: published,
    mature,
    available: true,
    uploadedBy: 'developer',
    cover: finalCover,
    coverFileName,
    desc,
    pricing,
    bookFileName,
    chapters,
    chapterCount: chapters.length,
    hasTxtContent: chapters.length > 0,
    uploadedAt: new Date().toISOString()
  };

  const nextBooksList = mergeBooksById(books, [newBookRecord]);
  const syncedAuthors = window.syncAndPruneAuthorsDirectory(nextBooksList);
  const authorIdMap = buildAuthorIdLookup(nextBooksList);
  const resolvedAuthorId = resolveAuthorIdsForBook(
    author,
    authorIdMap,
    syncedAuthors[0] ? syncedAuthors[0].authorId : 'AUTH-000'
  );
  newBookRecord.authorId = resolvedAuthorId;
  const added = nextBooksList.find((b) => b.bookId === nextBookId);
  if (added) added.authorId = resolvedAuthorId;

  window.devPendingBookTxtData = null;
  const saveRes = await persistSingleBookBackend(newBookRecord, nextBooksList);

  if (typeof closeDevModal === 'function') closeDevModal();
  if (typeof renderBooksSection === 'function') {
    renderBooksSection();
  } else if (typeof renderActiveDevTab === 'function') {
    renderActiveDevTab();
  }

  if (saveRes.ok) {
    showUploadNotice(`Uploaded "${title}" (${nextBookId}) to server & Authors Directory.`);
  } else {
    showUploadNotice(
      `Upload failed to reach server for "${title}" (${saveRes.error}). Please retry.`,
      true
    );
  }
};
