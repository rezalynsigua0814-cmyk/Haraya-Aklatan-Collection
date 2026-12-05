// backend/authors.js
// Syncs and displays all authors from the Book Collection and Author registry,
// with Biography, Era/Movement, and Featured Author management.
let authorSearchQuery = '';

window.getAllSystemAuthors = function () {
  const books = typeof getAllBackendBooks === 'function' ? getAllBackendBooks() : [];
  const storedAuthors = typeof getAuthors === 'function' ? getAuthors() : [];
  const profilesMap =
    window.DEV_COMMON && typeof window.DEV_COMMON.getAuthorProfilesMap === 'function'
      ? window.DEV_COMMON.getAuthorProfilesMap()
      : {};
  const authorMap = new Map();

  storedAuthors.forEach((a, idx) => {
    const fullName = `${a.firstName || ''} ${a.lastName || ''}`.trim() || a.name || '';
    if (!fullName) return;
    const key = fullName.toLowerCase();
    const prof = profilesMap[key] || {};
    authorMap.set(key, {
      authorId: a.authorId || `AUTH-${String(idx + 1).padStart(3, '0')}`,
      fullName,
      bio: prof.bio || a.bio || '',
      era: prof.era || a.era || '',
      featured: Boolean(prof.featured ?? a.featured),
      books: [],
      genres: new Set()
    });
  });

  books.forEach((b) => {
    const name = String(b.author || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!authorMap.has(key)) {
      const prof = profilesMap[key] || {};
      authorMap.set(key, {
        authorId: `AUTH-${String(authorMap.size + 1).padStart(3, '0')}`,
        fullName: name,
        bio: prof.bio || '',
        era: prof.era || '',
        featured: Boolean(prof.featured),
        books: [],
        genres: new Set()
      });
    }
    const entry = authorMap.get(key);
    if (!entry.books.includes(b.title)) {
      entry.books.push(b.title);
    }
    if (b.genre || b.category) {
      entry.genres.add(b.genre || b.category);
    }
  });

  return Array.from(authorMap.values());
};

window.getAuthorProfileByName = function (authorName) {
  const clean = String(authorName || '').trim();
  if (!clean) return null;
  const hit = window
    .getAllSystemAuthors()
    .find((a) => a.fullName.toLowerCase() === clean.toLowerCase());
  if (hit) {
    return {
      ...hit,
      genres: Array.from(hit.genres || [])
    };
  }
  return {
    authorId: 'AUTH-000',
    fullName: clean,
    bio: '',
    era: '',
    featured: false,
    books: [],
    genres: []
  };
};

window.syncAuthorFromBook = async function (authorFullName) {
  if (!authorFullName || typeof getAuthors !== 'function' || typeof saveAuthors !== 'function') return;
  const parts = authorFullName.trim().split(/\s+/);
  const firstName = parts[0] || authorFullName;
  const lastName = parts.slice(1).join(' ') || '';
  const current = getAuthors();
  const exists = current.some(
    (a) => `${a.firstName || ''} ${a.lastName || ''}`.trim().toLowerCase() === authorFullName.trim().toLowerCase()
  );
  if (!exists) {
    current.push({
      authorId: `AUTH-${String(current.length + 1).padStart(3, '0')}`,
      firstName,
      lastName
    });
    await saveAuthors(current);
  }
};

window.openEditAuthorProfileModal = function (authorFullName) {
  if (typeof openDevModal !== 'function' || !window.DEV_COMMON) return;
  const { escHTML, escAttr } = window.DEV_COMMON;
  const profile = window.getAuthorProfileByName(authorFullName);
  if (!profile) return;

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Edit Author Profile — ${escHTML(profile.fullName)}</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form onsubmit="saveAuthorProfileModal(event, '${escAttr(profile.fullName)}')">
      <div class="dev-field">
        <label for="auth-prof-era">Era / Literary Movement</label>
        <input type="text" id="auth-prof-era" value="${escAttr(profile.era || '')}" placeholder="e.g., Propaganda Movement, Martial Law Era, Contemporary">
      </div>
      <div class="dev-field">
        <label for="auth-prof-bio">Author Biography</label>
        <textarea id="auth-prof-bio" rows="4" placeholder="Enter author background and literary significance...">${escHTML(profile.bio || '')}</textarea>
      </div>
      <div class="dev-field">
        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; color:var(--text-cream);">
          <input type="checkbox" id="auth-prof-featured" ${profile.featured ? 'checked' : ''}>
          <span>Featured Author (highlighted in reader author profile modal)</span>
        </label>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
        <button type="submit" class="dev-btn primary">Save Profile</button>
      </div>
    </form>
  `);
};

window.saveAuthorProfileModal = function (event, authorFullName) {
  if (event) event.preventDefault();
  if (!window.DEV_COMMON) return;
  const era = (document.getElementById('auth-prof-era')?.value || '').trim();
  const bio = (document.getElementById('auth-prof-bio')?.value || '').trim();
  const featured = Boolean(document.getElementById('auth-prof-featured')?.checked);
  window.DEV_COMMON.saveAuthorProfile(authorFullName, { era, bio, featured });
  if (typeof closeDevModal === 'function') closeDevModal();
  window.renderAuthorsSection();
};

window.renderAuthorsSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view || !window.DEV_COMMON) return;
  const { escHTML, escAttr } = window.DEV_COMMON;

  const authors = window.getAllSystemAuthors();
  const q = authorSearchQuery.trim().toLowerCase();
  const filtered = authors.filter((a) => {
    if (!q) return true;
    return (
      a.authorId.toLowerCase().includes(q) ||
      a.fullName.toLowerCase().includes(q) ||
      (a.era || '').toLowerCase().includes(q) ||
      (a.bio || '').toLowerCase().includes(q) ||
      a.books.some((t) => t.toLowerCase().includes(q))
    );
  });

  view.innerHTML = `
    <div class="dev-panel">
      <div class="dev-search-box">
        <input type="text" id="dev-author-search" class="dev-search-input"
          placeholder="Search by Author ID, Author Name, Era, Biography, or Book Title..."
          value="${escAttr(authorSearchQuery)}">
        <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
      </div>
      <div class="dev-toolbar">
        <div class="dev-panel-title">Authors Directory (${filtered.length})</div>
      </div>
      <div class="dev-table-wrap">
        <table class="dev-table">
          <thead>
            <tr>
              <th>Author ID</th>
              <th>Author Name & Era</th>
              <th>Biography</th>
              <th>Published Titles</th>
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
                      const genresText = Array.from(a.genres).join(', ') || 'General';
                      return `
                        <tr>
                          <td><span class="id-code-pill">${escHTML(a.authorId)}</span></td>
                          <td>
                            <strong>${escHTML(a.fullName)}</strong>
                            <div style="font-size:0.74rem; color:var(--text-muted); margin-top:2px;">
                              ${escHTML(a.era || 'Era not specified')} • ${escHTML(genresText)}
                            </div>
                          </td>
                          <td style="max-width:300px; font-size:0.8rem; color:#cfc6ba; line-height:1.45;">
                            ${escHTML(a.bio || 'No biography added yet.')}
                          </td>
                          <td>${escHTML(a.books.join(', ') || 'None')}</td>
                          <td style="white-space:nowrap;">
                            ${
                              a.featured
                                ? '<span class="status-badge ok">Featured</span>'
                                : '<span class="status-badge neutral">Standard</span>'
                            }
                          </td>
                          <td style="white-space:nowrap;">
                            <button type="button" class="tbl-btn" onclick="openEditAuthorProfileModal('${escAttr(a.fullName)}')">Edit Bio</button>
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
