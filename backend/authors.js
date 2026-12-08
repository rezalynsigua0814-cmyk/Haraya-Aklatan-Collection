// backend/authors.js
// Authors Directory with Clickable Book Count per Author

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

function getAllCatalogBooksForAuthors() {
  if (typeof getCatalog === 'function') {
    const list = getCatalog();
    if (Array.isArray(list) && list.length) return list;
  }
  try {
    const raw = localStorage.getItem('haraya_catalog_data') || localStorage.getItem('haraya_books') || '[]';
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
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
  return getAllCatalogBooksForAuthors().filter(
    (b) => b && String(b.author || '').trim().toLowerCase() === target
  );
}

function buildAuthorsDirectoryList() {
  const books = getAllCatalogBooksForAuthors();
  const dbAuthors = typeof getAuthors === 'function' ? getAuthors() : [];
  const profiles = getAuthorProfilesMap();
  const byName = new Map();
  let seq = 1;

  const ensureEntry = (rawName, extra = {}) => {
    const cleanName = String(rawName || '').trim();
    if (!cleanName) return null;
    const key = cleanName.toLowerCase();
    if (!byName.has(key)) {
      const prof = profiles[key] || {};
      const authorId =
        String(extra.authorId || extra.id || prof.authorId || '').trim() ||
        `AUTH-${String(seq).padStart(3, '0')}`;
      seq++;
      byName.set(key, {
        authorId,
        name: cleanName,
        era: String(prof.era || extra.era || '').trim(),
        genreHint: String(extra.genre || extra.category || '').trim(),
        bio: String(prof.bio || extra.bio || '').trim(),
        featured: Boolean(prof.featured ?? extra.featured),
        books: []
      });
    }
    return byName.get(key);
  };

  if (Array.isArray(dbAuthors)) {
    dbAuthors.forEach((a) => {
      if (!a) return;
      const full = `${a.firstName || ''} ${a.lastName || ''}`.trim() || a.name || a.authorName || '';
      ensureEntry(full, a);
    });
  }

  books.forEach((b) => {
    if (!b || !b.author) return;
    const entry = ensureEntry(b.author, b);
    if (entry) {
      entry.books.push(b);
      if (!entry.genreHint && (b.genre || b.category)) {
        entry.genreHint = b.genre || b.category;
      }
    }
  });

  Object.entries(profiles).forEach(([key, prof]) => {
    if (!prof || !prof.name) return;
    const entry = ensureEntry(prof.name, prof);
    if (entry && entry.books.length === 0) {
      entry.books = getBooksForAuthorName(entry.name || key);
    }
  });

  return Array.from(byName.values()).sort((a, b) => a.authorId.localeCompare(b.authorId));
}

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
                  .map((bk) => {
                    const isAvail = bk.available !== false;
                    return `
                      <tr>
                        <td><span class="id-code-pill">${escapeAuthorHTML(bk.bookId || bk.id || 'N/A')}</span></td>
                        <td><strong>${escapeAuthorHTML(bk.title || 'Untitled')}</strong></td>
                        <td>${escapeAuthorHTML(bk.genre || bk.category || 'General')}</td>
                        <td>${escapeAuthorHTML(bk.published || 'N/A')}</td>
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
