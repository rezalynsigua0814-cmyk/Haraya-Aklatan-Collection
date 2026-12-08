// backend/authors.js
// Authors Directory with Clickable Book Count per Author
// Rule: Only authors with at least 1 book in Book Collection appear here;
// 0-book authors are removed, and Author IDs (AUTH-###) follow addition order.

let authorSearchQuery = '';

function escapeAuthorHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escapeAuthorAttr(str) {
  const AMP = String.fromCharCode(38);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, AMP + 'amp;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/'/g, AMP + '#39;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;');
}

function parseAuthorNumericId(rawId) {
  const m = String(rawId || '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function parseAuthorBookNumericId(book, fallbackIdx = 0) {
  if (!book) return fallbackIdx + 1;
  const m = String(book.bookId || '').match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) return n;
  }
  const idNum = parseInt(String(book.id || ''), 10);
  if (!isNaN(idNum) && idNum > 0) return idNum;
  return fallbackIdx + 1;
}

function formatAuthorBookId(book, fallbackIdx = 0) {
  const num = parseAuthorBookNumericId(book, fallbackIdx);
  return `BK-${String(num).padStart(3, '0')}`;
}

function formatAuthorBookGenres(book) {
  if (!book) return 'General';
  if (Array.isArray(book.genres) && book.genres.length > 0) {
    return book.genres.filter(Boolean).join(', ');
  }
  return String(book.genre || book.category || 'General');
}

function getAllCatalogBooksForAuthors() {
  if (typeof window.getAllBackendBooks === 'function') {
    const list = window.getAllBackendBooks();
    if (Array.isArray(list)) return list;
  }
  try {
    const raw = localStorage.getItem('haraya_catalog_data') ?? localStorage.getItem('haraya_books');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  if (typeof getCatalog === 'function') {
    const list = getCatalog();
    if (Array.isArray(list)) return list;
  }
  return [];
}

function getStoredAuthorsRaw() {
  const fromStore = typeof getAuthors === 'function' ? getAuthors() : [];
  let fromLocal = [];
  try {
    const raw = localStorage.getItem('haraya_authors_data') || localStorage.getItem('haraya_authors') || '[]';
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) fromLocal = parsed;
  } catch (e) {}

  if (Array.isArray(fromLocal) && fromLocal.length > 0) return fromLocal;
  return Array.isArray(fromStore) ? fromStore : [];
}

function getAuthorProfilesMap() {
  try {
    const raw = localStorage.getItem('haraya_author_profiles_v1') || '{}';
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveAuthorProfilesMap(mapObj) {
  try {
    localStorage.setItem('haraya_author_profiles_v1', JSON.stringify(mapObj || {}));
  } catch (e) {}
}

function getBooksForAuthorName(authorName) {
  const target = String(authorName || '').trim().toLowerCase();
  if (!target) return [];
  return getAllCatalogBooksForAuthors()
    .filter((b) => b && String(b.author || '').trim().toLowerCase() === target)
    .sort((a, b) => parseAuthorBookNumericId(b) - parseAuthorBookNumericId(a));
}

function persistPrunedAuthorsIfChanged(prunedStoredRecords) {
  const normalizedNext = JSON.stringify(
    prunedStoredRecords.map((a) => ({
      authorId: a.authorId,
      fullName: a.fullName,
      books: a.books
    }))
  );
  const currentLocal = getStoredAuthorsRaw();
  const normalizedCurrent = JSON.stringify(
    currentLocal.map((a) => ({
      authorId: String((a && a.authorId) || ''),
      fullName: String((a && (a.fullName || a.name || `${a.firstName || ''} ${a.lastName || ''}`)) || '').trim(),
      books: Array.isArray(a && a.books) ? a.books : []
    }))
  );

  if (normalizedNext === normalizedCurrent) return;

  try {
    localStorage.setItem('haraya_authors_data', JSON.stringify(prunedStoredRecords));
    localStorage.setItem('haraya_authors', JSON.stringify(prunedStoredRecords));
  } catch (e) {}

  if (typeof saveAuthors === 'function') {
    Promise.resolve(saveAuthors(prunedStoredRecords)).catch(() => {});
  }
}

function buildAuthorsDirectoryList() {
  const books = getAllCatalogBooksForAuthors();
  const dbAuthors = getStoredAuthorsRaw();
  const profiles = getAuthorProfilesMap();

  // Sort books in ascending upload order so newly discovered authors get IDs in order added
  const sortedBooksAsc = [...books].sort(
    (a, b) => parseAuthorBookNumericId(a) - parseAuthorBookNumericId(b)
  );

  const booksByAuthorKey = new Map();
  sortedBooksAsc.forEach((b) => {
    if (!b || !b.author) return;
    const cleanName = String(b.author).trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    if (!booksByAuthorKey.has(key)) {
      booksByAuthorKey.set(key, { displayName: cleanName, books: [] });
    }
    booksByAuthorKey.get(key).books.push(b);
  });

  // Track the highest existing AUTH-### number to preserve addition order
  let maxAuthorNum = 0;
  dbAuthors.forEach((a) => {
    const num = parseAuthorNumericId(a && (a.authorId || a.id));
    if (num > maxAuthorNum) maxAuthorNum = num;
  });

  // If the entire catalog is empty, clear stored authors so next author starts at AUTH-001
  if (booksByAuthorKey.size === 0) {
    persistPrunedAuthorsIfChanged([]);
    return [];
  }

  const directoryEntries = [];
  const storedRecords = [];
  const handledKeys = new Set();

  // 1. Keep existing authors in their original order ONLY if they still have >= 1 book
  dbAuthors.forEach((a) => {
    if (!a) return;
    const rawName = String(a.fullName || a.name || a.authorName || `${a.firstName || ''} ${a.lastName || ''}`).trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    if (handledKeys.has(key)) return;

    const bookGroup = booksByAuthorKey.get(key);
    if (!bookGroup || bookGroup.books.length === 0) return; // Remove 0-book authors

    handledKeys.add(key);
    let authorId = String(a.authorId || a.id || '').trim();
    if (!/^AUTH-\d+$/i.test(authorId)) {
      maxAuthorNum += 1;
      authorId = `AUTH-${String(maxAuthorNum).padStart(3, '0')}`;
    }

    const prof = profiles[key] || {};
    const displayName = bookGroup.displayName;
    const parts = displayName.split(/\s+/);
    const firstName = a.firstName || parts[0] || displayName;
    const lastName = a.lastName !== undefined ? a.lastName : parts.slice(1).join(' ');
    const genreSet = Array.from(
      new Set(bookGroup.books.map((bk) => formatAuthorBookGenres(bk)).filter(Boolean))
    );
    const bookIds = bookGroup.books.map((bk, i) => formatAuthorBookId(bk, i));

    storedRecords.push({
      ...a,
      authorId,
      firstName,
      lastName,
      fullName: displayName,
      name: displayName,
      books: bookIds
    });

    directoryEntries.push({
      authorId,
      name: displayName,
      fullName: displayName,
      firstName,
      lastName,
      era: String(prof.era || a.era || '').trim(),
      genreHint: genreSet.join(', '),
      bio: String(prof.bio || a.bio || '').trim(),
      featured: Boolean(prof.featured ?? a.featured),
      books: bookGroup.books
    });
  });

  // 2. Append any newly added authors from Book Collection in ascending addition order
  booksByAuthorKey.forEach((bookGroup, key) => {
    if (handledKeys.has(key) || bookGroup.books.length === 0) return;
    handledKeys.add(key);

    maxAuthorNum += 1;
    const authorId = `AUTH-${String(maxAuthorNum).padStart(3, '0')}`;
    const prof = profiles[key] || {};
    const displayName = bookGroup.displayName;
    const parts = displayName.split(/\s+/);
    const firstName = parts[0] || displayName;
    const lastName = parts.slice(1).join(' ');
    const genreSet = Array.from(
      new Set(bookGroup.books.map((bk) => formatAuthorBookGenres(bk)).filter(Boolean))
    );
    const bookIds = bookGroup.books.map((bk, i) => formatAuthorBookId(bk, i));

    storedRecords.push({
      authorId,
      firstName,
      lastName,
      fullName: displayName,
      name: displayName,
      books: bookIds,
      createdAt: new Date().toISOString()
    });

    directoryEntries.push({
      authorId,
      name: displayName,
      fullName: displayName,
      firstName,
      lastName,
      era: String(prof.era || '').trim(),
      genreHint: genreSet.join(', '),
      bio: String(prof.bio || '').trim(),
      featured: Boolean(prof.featured),
      books: bookGroup.books
    });
  });

  // Sort strictly by addition order (AUTH-001, AUTH-002, ...)
  storedRecords.sort((a, b) => parseAuthorNumericId(a.authorId) - parseAuthorNumericId(b.authorId));
  directoryEntries.sort((a, b) => parseAuthorNumericId(a.authorId) - parseAuthorNumericId(b.authorId));

  persistPrunedAuthorsIfChanged(storedRecords);
  return directoryEntries;
}

window.getAllSystemAuthors = buildAuthorsDirectoryList;

window.syncAuthorFromBook = function (authorName) {
  const cleanName = String(authorName || '').trim();
  if (!cleanName) return null;
  const list = buildAuthorsDirectoryList();
  return list.find((a) => a.name.toLowerCase() === cleanName.toLowerCase()) || null;
};

window.openAuthorBooksModal = function (authorName) {
  const cleanName = String(authorName || '').trim();
  if (!cleanName || typeof openDevModal !== 'function') return;

  const matchingBooks = getBooksForAuthorName(cleanName);

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Books by ${escapeAuthorHTML(cleanName)} (${matchingBooks.length})</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()" title="Close">×</button>
    </div>
    ${
      matchingBooks.length === 0
        ? `<p style="color: var(--text-muted); font-size: 0.88rem; padding: 12px 0;">No books currently listed for ${escapeAuthorHTML(cleanName)} on the website.</p>`
        : `
          <div class="dev-table-wrap">
            <table class="dev-table">
              <thead>
                <tr>
                  <th>Book ID</th>
                  <th>Title</th>
                  <th>Genre</th>
                  <th>Year</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${matchingBooks
                  .map((bk, idx) => {
                    const isAvail = bk.available !== false;
                    return `
                      <tr>
                        <td><span class="id-code-pill">${escapeAuthorHTML(formatAuthorBookId(bk, idx))}</span></td>
                        <td><strong>${escapeAuthorHTML(bk.title || 'Untitled')}</strong></td>
                        <td>${escapeAuthorHTML(formatAuthorBookGenres(bk))}</td>
                        <td>${escapeAuthorHTML(bk.published || bk.publishedYear || 'N/A')}</td>
                        <td><span class="status-badge ${isAvail ? 'ok' : 'neutral'}">${isAvail ? 'Available' : 'Unavailable'}</span></td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `
    }
    <div style="margin-top: 16px; text-align: right;">
      <button type="button" class="dev-btn primary" onclick="closeDevModal()">Close</button>
    </div>
  `);
};

window.openEditAuthorBioModal = function (authorName) {
  const cleanName = String(authorName || '').trim();
  if (!cleanName || typeof openDevModal !== 'function') return;

  const list = buildAuthorsDirectoryList();
  const entry = list.find((a) => a.name.toLowerCase() === cleanName.toLowerCase()) || {
    authorId: 'AUTH-000',
    name: cleanName,
    era: '',
    bio: '',
    featured: false
  };

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Edit Author — ${escapeAuthorHTML(entry.name)}</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()" title="Close">×</button>
    </div>
    <form onsubmit="saveAuthorProfileEdit(event, '${escapeAuthorAttr(entry.name.replace(/\\/g, '\\\\').replace(/'/g, "\\'"))}')">
      <div class="dev-field">
        <label for="dev-author-era">Era / Period</label>
        <input type="text" id="dev-author-era" value="${escapeAuthorAttr(entry.era)}" placeholder="e.g., 19th Century, Contemporary">
      </div>
      <div class="dev-field">
        <label for="dev-author-bio">Biography</label>
        <textarea id="dev-author-bio" rows="4" placeholder="Write author biography...">${escapeAuthorHTML(entry.bio)}</textarea>
      </div>
      <div class="dev-field" style="flex-direction: row; align-items: center; gap: 8px;">
        <input type="checkbox" id="dev-author-featured" ${entry.featured ? 'checked' : ''} style="width: auto;">
        <label for="dev-author-featured" style="margin: 0;">Featured Author</label>
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
        <button type="submit" class="dev-btn primary">Save Author</button>
      </div>
    </form>
  `);
};

window.saveAuthorProfileEdit = function (event, authorName) {
  if (event) event.preventDefault();
  const cleanName = String(authorName || '').trim();
  if (!cleanName) return;

  const key = cleanName.toLowerCase();
  const profiles = getAuthorProfilesMap();
  const existing = profiles[key] || {};

  profiles[key] = {
    ...existing,
    name: cleanName,
    era: (document.getElementById('dev-author-era')?.value || '').trim(),
    bio: (document.getElementById('dev-author-bio')?.value || '').trim(),
    featured: Boolean(document.getElementById('dev-author-featured')?.checked)
  };

  saveAuthorProfilesMap(profiles);
  closeDevModal();
  window.renderAuthorsSection();
};

window.renderAuthorsSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view) return;

  const allAuthors = buildAuthorsDirectoryList();
  const q = authorSearchQuery.trim().toLowerCase();

  const filtered = allAuthors.filter((a) => {
    if (!q) return true;
    const countLabel = `${a.books.length} ${a.books.length === 1 ? 'book' : 'books'}`.toLowerCase();
    const bookTitles = a.books.map((b) => String(b.title || '').toLowerCase()).join(' ');
    return (
      String(a.authorId || '').toLowerCase().includes(q) ||
      String(a.name || '').toLowerCase().includes(q) ||
      String(a.era || '').toLowerCase().includes(q) ||
      String(a.genreHint || '').toLowerCase().includes(q) ||
      String(a.bio || '').toLowerCase().includes(q) ||
      countLabel.includes(q) ||
      bookTitles.includes(q)
    );
  });

  view.innerHTML = `
    <div class="dev-panel">
      <div class="dev-search-box">
        <input type="text" id="dev-author-search" class="dev-search-input"
               placeholder="Search by Author ID, Author Name, Era, Biography, Book Count, or Book Title..."
               value="${escapeAuthorAttr(authorSearchQuery)}">
        <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
      </div>
      <div class="dev-toolbar">
        <div class="dev-panel-title">Authors Directory (${allAuthors.length})</div>
      </div>
      <div class="dev-table-wrap">
        <table class="dev-table">
          <thead>
            <tr>
              <th>Author ID</th>
              <th>Author Name & Era</th>
              <th>Biography</th>
              <th>Books in Collection</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:30px; color:var(--text-muted);">No authors found.</td></tr>`
                : filtered
                    .map((a) => {
                      const bookCount = a.books.length;
                      const countText = `${bookCount} ${bookCount === 1 ? 'book' : 'books'}`;
                      const safeNameArg = escapeAuthorAttr(
                        String(a.name).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
                      );
                      const subMeta = [a.era || 'Era not specified', a.genreHint].filter(Boolean).join(' • ');

                      return `
                        <tr>
                          <td><span class="id-code-pill">${escapeAuthorHTML(a.authorId)}</span></td>
                          <td>
                            <div style="font-weight:700; color:var(--text-cream);">${escapeAuthorHTML(a.name)}</div>
                            <div style="font-size:0.76rem; color:var(--text-muted); margin-top:2px;">${escapeAuthorHTML(subMeta)}</div>
                          </td>
                          <td style="color: var(--text-muted); max-width: 280px;">${escapeAuthorHTML(a.bio || 'No biography added yet.')}</td>
                          <td>
                            <button type="button" class="tbl-btn" onclick="openAuthorBooksModal('${safeNameArg}')" title="View all books by ${escapeAuthorAttr(a.name)}">
                              ${escapeAuthorHTML(countText)}
                            </button>
                          </td>
                          <td><span class="status-badge ${a.featured ? 'ok' : 'neutral'}">${a.featured ? 'FEATURED' : 'STANDARD'}</span></td>
                          <td>
                            <div class="table-action-group">
                              <button type="button" class="tbl-btn" onclick="openEditAuthorBioModal('${safeNameArg}')">Edit Bio</button>
                            </div>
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

  const inp = document.getElementById('dev-author-search');
  if (inp) {
    inp.addEventListener('input', (e) => {
      authorSearchQuery = e.target.value;
      window.renderAuthorsSection();
      const el = document.getElementById('dev-author-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }
};
