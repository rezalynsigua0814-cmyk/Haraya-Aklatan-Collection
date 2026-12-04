// backend/books.js
// Manages the Book Collection section: displays Author ID below each Author Name,
// balanced column spacing, filters, centered headers, inline dropdowns,
// and Edit/Upload modals with inline + Category creation.

let bookSearchQuery = '';
let selectedGenreFilter = 'ALL';
let selectedAuthorFilter = 'ALL';
let selectedYearFilter = 'ALL';
let selectedAgeFilter = 'ALL';
let selectedStatusFilter = 'ALL';
let selectedTierPreviewByBook = {};

const DEFAULT_BACKEND_BOOKS = [
  {
    id: 1,
    bookId: 'BK-001',
    title: 'Noli Me Tángere',
    author: 'José Rizal',
    genre: 'Classic',
    category: 'Classic',
    published: '1887',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400',
    desc: "José Rizal's foundational 1887 novel exposing the inequities of Spanish colonial rule in the Philippines.",
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 2,
    bookId: 'BK-002',
    title: 'El Filibusterismo',
    author: 'José Rizal',
    genre: 'Classic',
    category: 'Classic',
    published: '1891',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=400',
    desc: 'The darker, revolutionary sequel to Noli Me Tángere following the mysterious jeweler Simoun.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 3,
    bookId: 'BK-003',
    title: 'Florante at Laura',
    author: 'Francisco Balagtas',
    genre: 'Poetry',
    category: 'Poetry',
    published: '1838',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1476275466078-4007374efbbe?auto=format&fit=crop&q=80&w=400',
    desc: 'A masterwork of Tagalog metrical romance chronicling love, betrayal, and justice.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 4,
    bookId: 'BK-004',
    title: 'Ibong Adarna',
    author: 'José de la Cruz',
    genre: 'Folklore',
    category: 'Folklore',
    published: '1850',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&q=80&w=400',
    desc: 'The beloved corrido about three princes of Berbania on a quest to capture the mythical singing bird.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 5,
    bookId: 'BK-005',
    title: 'Mga Ibong Mandaragit',
    author: 'Amado V. Hernandez',
    genre: 'Historical Fiction',
    category: 'Historical Fiction',
    published: '1969',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&q=80&w=400',
    desc: 'A socio-political novel set after World War II exploring agrarian reform and national awakening.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 6,
    bookId: 'BK-006',
    title: "Dekada '70",
    author: 'Lualhati Bautista',
    genre: 'History',
    category: 'History',
    published: '1983',
    mature: true,
    available: true,
    cover: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400',
    desc: 'The story of Amanda Bartolome and her family navigating the Martial Law era in the 1970s.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 7,
    bookId: 'BK-007',
    title: 'Banaag at Sikat',
    author: 'Lope K. Santos',
    genre: 'Classic',
    category: 'Classic',
    published: '1906',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=400',
    desc: 'A landmark Tagalog novel weaving romance with early 20th-century labor movements.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 8,
    bookId: 'BK-008',
    title: 'Po-on (Dusk)',
    author: 'F. Sionil José',
    genre: 'Historical Fiction',
    category: 'Historical Fiction',
    published: '1984',
    mature: false,
    available: true,
    cover: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&q=80&w=400',
    desc: 'The opening novel of the Rosales Saga following Istak Samson and his family across Luzon.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 9,
    bookId: 'BK-009',
    title: 'Smaller and Smaller Circles',
    author: 'F.H. Batacan',
    genre: 'Mystery',
    category: 'Mystery',
    published: '2002',
    mature: true,
    available: true,
    cover: 'https://images.unsplash.com/photo-1507842229356-51c61504d3ab?auto=format&fit=crop&q=80&w=400',
    desc: 'Two Jesuit priests use forensic science to track down a serial killer in Payatas, Manila.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  },
  {
    id: 10,
    bookId: 'BK-010',
    title: 'Ilustrado',
    author: 'Miguel Syjuco',
    genre: 'Contemporary',
    category: 'Contemporary',
    published: '2008',
    mature: true,
    available: true,
    cover: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&q=80&w=400',
    desc: 'A literary mystery spanning 150 years of Philippine history.',
    pricing: [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ]
  }
];

(function injectBackendBooksTableStyles() {
  if (document.getElementById('backend-books-table-styles')) return;
  const style = document.createElement('style');
  style.id = 'backend-books-table-styles';
  style.textContent = `
    /* Maximize usable horizontal workspace space */
    .dev-workspace {
      padding: 18px 20px 50px !important;
    }
    .dev-panel.books-panel-wide {
      padding: 20px 20px;
    }
    .books-panel-wide .dev-toolbar {
      gap: 10px;
    }
    .books-panel-wide .dev-toolbar-actions {
      gap: 8px;
    }
    .books-panel-wide .dev-toolbar-actions .dev-select,
    .books-panel-wide .dev-toolbar-actions .dev-btn {
      padding: 7px 10px;
      font-size: 0.78rem;
    }
    .dev-table.books-collection-table {
      width: 100%;
      table-layout: auto;
      border-collapse: collapse;
    }
    .dev-table.books-collection-table th {
      text-align: center !important;
      vertical-align: middle;
      white-space: normal;
      line-height: 1.28;
      padding: 10px 6px;
      font-size: 0.7rem;
    }
    .dev-table.books-collection-table td {
      padding: 10px 6px;
      vertical-align: middle;
      font-size: 0.82rem;
    }
    .books-collection-table th.col-book-id,
    .books-collection-table td.col-book-id {
      width: 8.5%;
      min-width: 96px;
      white-space: nowrap;
      text-align: center;
      padding: 10px 18px 10px 8px !important;
    }
    .books-collection-table .col-book-id .id-code-pill {
      padding: 4px 9px;
      font-size: 0.75rem;
    }
    .books-collection-table th.col-book-title,
    .books-collection-table td.col-book-title {
      width: 22.5%;
      min-width: 210px;
      padding: 10px 8px 10px 16px !important;
    }
    .books-collection-table th.col-book-genre,
    .books-collection-table td.col-book-genre {
      width: 10.5%;
      min-width: 92px;
      text-align: center;
      padding: 10px 6px !important;
    }
    .books-collection-table th.col-book-author,
    .books-collection-table td.col-book-author {
      width: 13%;
      min-width: 122px;
      text-align: center;
      padding: 10px 6px !important;
    }
    .book-author-name {
      color: var(--text-cream);
      font-weight: 600;
      line-height: 1.3;
    }
    .book-author-id {
      font-family: monospace;
      font-size: 0.72rem;
      color: var(--text-muted);
      margin-top: 3px;
      letter-spacing: 0.3px;
    }
    .books-collection-table th.col-book-year,
    .books-collection-table td.col-book-year {
      width: 8%;
      min-width: 72px;
      text-align: center;
      white-space: nowrap;
      padding: 10px 6px !important;
    }
    .books-collection-table th.col-book-price,
    .books-collection-table td.col-book-price {
      width: 13.5%;
      min-width: 142px;
      white-space: nowrap;
      text-align: center;
      padding: 10px 6px !important;
    }
    .books-collection-table th.col-book-audience,
    .books-collection-table td.col-book-audience {
      width: 10%;
      min-width: 104px;
      white-space: nowrap;
      text-align: center;
      padding: 10px 5px !important;
    }
    .books-collection-table th.col-book-status,
    .books-collection-table td.col-book-status {
      width: 11.5%;
      min-width: 132px;
      white-space: nowrap;
      text-align: center;
      padding: 10px 5px !important;
    }
    .books-collection-table th.col-book-edit,
    .books-collection-table td.col-book-edit {
      width: 2.5%;
      min-width: 40px;
      text-align: center;
      padding: 10px 4px !important;
    }
    .book-title-cell-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: left;
    }
    .book-title-cell-text {
      font-weight: 700;
      color: var(--text-cream);
      line-height: 1.35;
      word-break: break-word;
    }
    .price-tier-select-compact {
      padding: 4px 5px !important;
      font-size: 0.74rem !important;
    }
    .inline-status-select {
      font-family: 'Montserrat', sans-serif;
      font-size: 0.71rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.2px;
      padding: 5px 6px;
      border-radius: 5px;
      cursor: pointer;
      outline: none;
      transition: all 0.2s ease;
      text-align: center;
      width: auto;
      white-space: nowrap;
    }
    .inline-status-select.audience-select {
      min-width: 96px;
    }
    .inline-status-select.availability-select {
      min-width: 126px;
    }
    .inline-status-select.ok {
      background: rgba(24, 42, 22, 0.92);
      border: 1px solid var(--status-ok);
      color: #7ee276;
    }
    .inline-status-select.err {
      background: rgba(54, 20, 20, 0.92);
      border: 1px solid var(--status-err);
      color: #ff9c99;
    }
    .inline-status-select:hover,
    .inline-status-select:focus {
      filter: brightness(1.15);
      box-shadow: 0 0 8px rgba(140, 98, 57, 0.45);
    }
    .inline-status-select option {
      background: #14100d;
      color: #f5f2eb;
      font-weight: 600;
      text-transform: none;
    }
    .book-edit-icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      background: rgba(38, 29, 23, 0.95);
      border: 1px solid var(--border-brown);
      color: var(--text-cream);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .book-edit-icon-btn:hover {
      background: var(--btn-brown-hover);
      border-color: var(--text-cream);
      box-shadow: 0 0 8px var(--accent-glow);
      transform: scale(1.06);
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
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&' + 'amp;')
    .replace(/"/g, '&' + 'quot;')
    .replace(/'/g, '&' + '#39;')
    .replace(/</g, '&' + 'lt;')
    .replace(/>/g, '&' + 'gt;');
}

function formatBookIdBadge(book, idx) {
  const raw = String(book.bookId || '');
  if (raw.toUpperCase().startsWith('BK-')) {
    const digits =
      raw.replace(/\D/g, '').replace(/^1000*/, '') || String(book.id || idx + 1);
    return `BK-${digits.padStart(3, '0')}`;
  }
  const num = String(book.id || idx + 1).replace(/\D/g, '') || '1';
  return `BK-${num.padStart(3, '0')}`;
}

function buildAuthorIdLookup(allBooks) {
  const map = new Map();
  if (typeof window.getAllSystemAuthors === 'function') {
    const sysAuthors = window.getAllSystemAuthors();
    if (Array.isArray(sysAuthors)) {
      sysAuthors.forEach((a) => {
        if (a && a.fullName && a.authorId) {
          map.set(String(a.fullName).trim().toLowerCase(), String(a.authorId));
        }
      });
    }
  }
  const storedAuthors = typeof getAuthors === 'function' ? getAuthors() : [];
  if (Array.isArray(storedAuthors)) {
    storedAuthors.forEach((a, idx) => {
      const fullName = `${a.firstName || ''} ${a.lastName || ''}`.trim() || a.name || '';
      if (!fullName) return;
      const key = fullName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, a.authorId || `AUTH-${String(idx + 1).padStart(3, '0')}`);
      }
    });
  }
  (allBooks || []).forEach((b) => {
    const name = String((b && b.author) || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, `AUTH-${String(map.size + 1).padStart(3, '0')}`);
    }
  });
  return map;
}

function resolveBackendPublishedYear(book) {
  if (!book) return 'N/A';
  const raw = String(book.published || book.publishedYear || book.year || '').trim();
  if (raw && raw.toUpperCase() !== 'N/A') return raw;
  const match = DEFAULT_BACKEND_BOOKS.find(
    (d) =>
      (book.bookId && String(d.bookId).toUpperCase() === String(book.bookId).toUpperCase()) ||
      (book.title && String(d.title).toLowerCase() === String(book.title).toLowerCase())
  );
  return match && match.published ? String(match.published) : 'N/A';
}

function getBookTiers(book) {
  if (typeof window.normalizeBookPricingTiers === 'function') {
    return window.normalizeBookPricingTiers(book.pricing);
  }
  if (Array.isArray(book.pricing) && book.pricing.length > 0) {
    return book.pricing;
  }
  return [
    { duration: '7 Days', days: 7, price: 85 },
    { duration: '15 Days', days: 15, price: 150 },
    { duration: '30 Days', days: 30, price: 250 },
    { duration: '60 Days', days: 60, price: 450 },
    { duration: '90 Days', days: 90, price: 600 }
  ];
}

function getAllAvailableGenres(allBooks) {
  const dbCategories = typeof getCategories === 'function' ? getCategories() : [];
  const bookGenres = (allBooks || [])
    .map((b) => b.genre || b.category)
    .filter(Boolean);
  return Array.from(
    new Set([
      ...dbCategories,
      ...bookGenres,
      'Classic',
      'Poetry',
      'Folklore',
      'Historical Fiction',
      'History',
      'Mystery',
      'Contemporary'
    ])
  );
}

window.getAllBackendBooks = function () {
  let list = typeof getCatalog === 'function' ? getCatalog() : [];
  if (!Array.isArray(list) || list.length === 0) {
    try {
      const raw =
        localStorage.getItem('haraya_catalog_data') || localStorage.getItem('haraya_books');
      if (raw) list = JSON.parse(raw);
    } catch (e) {}
  }
  if (!Array.isArray(list) || list.length === 0) {
    list = DEFAULT_BACKEND_BOOKS.map((b) => ({ ...b }));
    persistBackendBooks(list);
    return list;
  }
  let patched = false;
  const enriched = list.map((b) => {
    if (!b) return b;
    const currentPub = String(b.published || '').trim();
    if (!currentPub || currentPub.toUpperCase() === 'N/A') {
      const resolvedPub = resolveBackendPublishedYear(b);
      if (resolvedPub !== 'N/A') {
        patched = true;
        return { ...b, published: resolvedPub };
      }
    }
    return b;
  });
  if (patched) {
    try {
      localStorage.setItem('haraya_catalog_data', JSON.stringify(enriched));
      localStorage.setItem('haraya_books', JSON.stringify(enriched));
    } catch (e) {}
  }
  return enriched;
};

async function persistBackendBooks(booksArray) {
  try {
    localStorage.setItem('haraya_catalog_data', JSON.stringify(booksArray));
    localStorage.setItem('haraya_books', JSON.stringify(booksArray));
  } catch (e) {}
  if (typeof saveCatalog === 'function') {
    await saveCatalog(booksArray);
  }
  try {
    await fetch('http://localhost:3000/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(booksArray)
    });
  } catch (e) {}
}

window.renderBooksSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view) return;

  const allBooks = getAllBackendBooks();
  const allGenres = getAllAvailableGenres(allBooks);
  const authorIdMap = buildAuthorIdLookup(allBooks);

  const preparedBooks = allBooks.map((b, origIdx) => {
    const cleanId = formatBookIdBadge(b, origIdx);
    const pubYear = resolveBackendPublishedYear(b);
    const isAvailable = b.available !== false;
    const authorName = String(b.author || 'Unknown').trim();
    const authorId =
      b.authorId || authorIdMap.get(authorName.toLowerCase()) || 'AUTH-000';
    return {
      book: b,
      cleanId,
      pubYear,
      author: authorName,
      authorId,
      genre: String(b.genre || b.category || 'General'),
      isAvailable
    };
  });

  const uniqueAuthors = Array.from(
    new Set(preparedBooks.map((item) => item.author).filter(Boolean))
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
      item.genre.toLowerCase() !== selectedGenreFilter.toLowerCase()
    ) {
      return false;
    }
    if (
      selectedAuthorFilter !== 'ALL' &&
      item.author.toLowerCase() !== selectedAuthorFilter.toLowerCase()
    ) {
      return false;
    }
    if (selectedYearFilter !== 'ALL' && item.pubYear !== selectedYearFilter) {
      return false;
    }
    if (selectedAgeFilter === 'GENERAL' && b.mature) {
      return false;
    }
    if (selectedAgeFilter === 'MATURE' && !b.mature) {
      return false;
    }
    if (selectedStatusFilter === 'AVAILABLE' && !item.isAvailable) {
      return false;
    }
    if (selectedStatusFilter === 'UNAVAILABLE' && item.isAvailable) {
      return false;
    }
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
                  `<option value="${escapeBookAttr(g)}" ${selectedGenreFilter === g ? 'selected' : ''}>${escapeBookHTML(g)}</option>`
              )
              .join('')}
          </select>
          <select class="dev-select" onchange="setBackendAuthorFilter(this.value)" title="Filter by Author">
            <option value="ALL" ${selectedAuthorFilter === 'ALL' ? 'selected' : ''}>All Authors</option>
            ${uniqueAuthors
              .map(
                (a) =>
                  `<option value="${escapeBookAttr(a)}" ${selectedAuthorFilter === a ? 'selected' : ''}>${escapeBookHTML(a)}</option>`
              )
              .join('')}
          </select>
          <select class="dev-select" onchange="setBackendYearFilter(this.value)" title="Filter by Published Year">
            <option value="ALL" ${selectedYearFilter === 'ALL' ? 'selected' : ''}>All Years</option>
            ${uniqueYears
              .map(
                (y) =>
                  `<option value="${escapeBookAttr(y)}" ${selectedYearFilter === y ? 'selected' : ''}>${escapeBookHTML(y)}</option>`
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
              ? `
                <button type="button" class="dev-btn" onclick="resetBackendBookFilters()"
                  title="Clear all active filters"
                  style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">
                  Reset
                </button>
              `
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
                ? `<tr><td colspan="9" style="text-align:center; padding:30px; color:var(--text-muted);">
                    No books matched your active filters.
                    ${hasActiveFilters ? '<button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetBackendBookFilters()">Reset Filters</button>' : ''}
                  </td></tr>`
                : filtered
                    .map((item) => {
                      const b = item.book;
                      const cleanId = item.cleanId;
                      const tiers = getBookTiers(b);
                      const tierIdx = selectedTierPreviewByBook[cleanId] || 0;
                      const activeTier = tiers[tierIdx] || tiers[0];
                      return `
                        <tr>
                          <td class="col-book-id">
                            <span class="id-code-pill">${escapeBookHTML(cleanId)}</span>
                          </td>
                          <td class="col-book-title">
                            <div class="book-title-cell-wrap">
                              <img src="${escapeBookAttr(b.cover || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400')}"
                                alt="${escapeBookAttr(b.title)}"
                                style="width:36px; height:50px; object-fit:cover; border-radius:4px; border:1px solid var(--border-brown); flex-shrink:0;">
                              <div class="book-title-cell-text">${escapeBookHTML(b.title)}</div>
                            </div>
                          </td>
                          <td class="col-book-genre">${escapeBookHTML(item.genre)}</td>
                          <td class="col-book-author">
                            <div class="book-author-name">${escapeBookHTML(item.author)}</div>
                            <div class="book-author-id">${escapeBookHTML(item.authorId)}</div>
                          </td>
                          <td class="col-book-year">${escapeBookHTML(item.pubYear)}</td>
                          <td class="col-book-price">
                            <div style="display:inline-flex; align-items:center; justify-content:center; gap:6px; white-space:nowrap;">
                              <select class="dev-select price-tier-select-compact"
                                onchange="changeBookTierPreview('${escapeBookAttr(cleanId)}', this.value)">
                                ${tiers
                                  .map(
                                    (t, tIndex) =>
                                      `<option value="${tIndex}" ${tIndex === tierIdx ? 'selected' : ''}>${escapeBookHTML(t.duration)}</option>`
                                  )
                                  .join('')}
                              </select>
                              <span class="price-text-cream">₱${Number(activeTier.price).toFixed(2)}</span>
                            </div>
                          </td>
                          <td class="col-book-audience">
                            <select class="inline-status-select audience-select ${b.mature ? 'err' : 'ok'}"
                              onchange="setBookTargetAudience('${escapeBookAttr(cleanId)}', this.value)"
                              title="Change Target Audience">
                              <option value="false" ${!b.mature ? 'selected' : ''}>All Age</option>
                              <option value="true" ${b.mature ? 'selected' : ''}>18+</option>
                            </select>
                          </td>
                          <td class="col-book-status">
                            <select class="inline-status-select availability-select ${item.isAvailable ? 'ok' : 'err'}"
                              onchange="setBookAvailabilityStatus('${escapeBookAttr(cleanId)}', this.value)"
                              title="${item.isAvailable ? 'Visible on customer frontend' : 'Hidden from customer frontend'}">
                              <option value="true" ${item.isAvailable ? 'selected' : ''}>Available</option>
                              <option value="false" ${!item.isAvailable ? 'selected' : ''}>Unavailable</option>
                            </select>
                          </td>
                          <td class="col-book-edit">
                            <button type="button" class="book-edit-icon-btn"
                              onclick="openEditBookModal('${escapeBookAttr(cleanId)}')"
                              title="Edit Book Information"
                              aria-label="Edit ${escapeBookAttr(b.title)}">
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                              </svg>
                            </button>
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

/* ================= FILTER & INLINE DROPDOWN HANDLERS ================= */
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
  books.forEach((b, idx) => {
    if (formatBookIdBadge(b, idx) === cleanId) {
      b.mature = isMature;
    }
  });
  await persistBackendBooks(books);
  renderActiveDevTab();
};

window.setBookAvailabilityStatus = async function (cleanId, isAvailableVal) {
  const isAvailable = String(isAvailableVal) === 'true';
  const books = getAllBackendBooks();
  books.forEach((b, idx) => {
    if (formatBookIdBadge(b, idx) === cleanId) {
      b.available = isAvailable;
    }
  });
  await persistBackendBooks(books);
  renderActiveDevTab();
};

window.deleteBackendBook = async function (cleanId) {
  if (!confirm(`Are you sure you want to delete book ${cleanId}?`)) return;
  const books = getAllBackendBooks().filter((b, idx) => formatBookIdBadge(b, idx) !== cleanId);
  await persistBackendBooks(books);
  if (typeof closeDevModal === 'function') closeDevModal();
  renderActiveDevTab();
};

/* ================= INLINE + CATEGORY HELPER (USED INSIDE UPLOAD & EDIT MODALS) ================= */
function buildGenreFieldWithInlineCategory(selectId, genres, selectedGenre = '') {
  const safeSelectId = escapeBookAttr(selectId);
  return `
    <div class="dev-field">
      <label for="${safeSelectId}">Genre / Category</label>
      <div style="display:flex; gap:8px; align-items:center;">
        <select id="${safeSelectId}" required style="flex:1;">
          ${genres
            .map(
              (g) =>
                `<option value="${escapeBookAttr(g)}" ${
                  selectedGenre && g.toLowerCase() === selectedGenre.toLowerCase() ? 'selected' : ''
                }>${escapeBookHTML(g)}</option>`
            )
            .join('')}
        </select>
        <button type="button" class="dev-btn" onclick="toggleInlineCategoryInput('${safeSelectId}')" title="Add a new genre/category">
          + Category
        </button>
      </div>
      <div id="inline-cat-wrap-${safeSelectId}" style="display:none; margin-top:8px; gap:8px; align-items:center;">
        <input type="text" id="inline-cat-input-${safeSelectId}"
          placeholder="New genre (e.g., Sci-Fi, Biography)"
          style="flex:1;"
          onkeydown="if (event.key === 'Enter') { event.preventDefault(); addInlineCategory('${safeSelectId}'); }">
        <button type="button" class="dev-btn primary" onclick="addInlineCategory('${safeSelectId}')">Add</button>
        <button type="button" class="dev-btn" onclick="toggleInlineCategoryInput('${safeSelectId}', false)">Cancel</button>
      </div>
      <div id="inline-cat-msg-${safeSelectId}" style="font-size:0.74rem; margin-top:4px; min-height:14px;"></div>
    </div>
  `;
}

window.toggleInlineCategoryInput = function (selectId, forceState) {
  const wrap = document.getElementById(`inline-cat-wrap-${selectId}`);
  const inp = document.getElementById(`inline-cat-input-${selectId}`);
  const msg = document.getElementById(`inline-cat-msg-${selectId}`);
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

window.addInlineCategory = async function (selectId) {
  const selectEl = document.getElementById(selectId);
  const inp = document.getElementById(`inline-cat-input-${selectId}`);
  const msg = document.getElementById(`inline-cat-msg-${selectId}`);
  if (!selectEl || !inp) return;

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
      await saveCategories(current);
    }
  }

  let matchedOpt = Array.from(selectEl.options).find(
    (opt) => opt.value.toLowerCase() === val.toLowerCase()
  );
  if (!matchedOpt) {
    matchedOpt = document.createElement('option');
    matchedOpt.value = val;
    matchedOpt.textContent = val;
    selectEl.appendChild(matchedOpt);
  }
  selectEl.value = matchedOpt.value;

  window.toggleInlineCategoryInput(selectId, false);
  if (msg) {
    msg.style.color = '#7ee276';
    msg.innerText = `Category "${matchedOpt.value}" selected.`;
  }
};

/* ================= EDIT BOOK INFORMATION MODAL ================= */
window.openEditBookModal = function (cleanId) {
  const allBooks = getAllBackendBooks();
  const bookIndex = allBooks.findIndex((b, idx) => formatBookIdBadge(b, idx) === cleanId);
  if (bookIndex === -1) return;
  const b = allBooks[bookIndex];
  const genres = getAllAvailableGenres(allBooks);
  const currentGenre = String(b.genre || b.category || 'Classic');
  const currentYear = resolveBackendPublishedYear(b);
  const tiers = getBookTiers(b);
  const getTierPrice = (d, fallback) => {
    const found = tiers.find((t) => Number(t.days) === d);
    return found ? Number(found.price) : fallback;
  };
  const currentCover =
    b.cover ||
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';
  const isAvailable = b.available !== false;

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Edit Book Information (${escapeBookHTML(cleanId)})</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form onsubmit="submitEditedBook(event, '${escapeBookAttr(cleanId)}')">
      <div class="dev-form-grid">
        <div class="dev-field">
          <label>Title Book</label>
          <input type="text" id="edit-book-title" required value="${escapeBookAttr(b.title || '')}">
        </div>
        <div class="dev-field">
          <label>Author Full Name</label>
          <input type="text" id="edit-book-author" required value="${escapeBookAttr(b.author || '')}">
        </div>
      </div>
      <div class="dev-form-grid">
        ${buildGenreFieldWithInlineCategory('edit-book-genre', genres, currentGenre)}
        <div class="dev-field">
          <label>Published Year</label>
          <input type="text" id="edit-book-published"
            value="${escapeBookAttr(currentYear === 'N/A' ? '' : currentYear)}"
            placeholder="e.g., 1972">
        </div>
      </div>
      <div class="dev-form-grid">
        <div class="dev-field">
          <label>Target Audience</label>
          <select id="edit-book-mature">
            <option value="false" ${!b.mature ? 'selected' : ''}>All Age</option>
            <option value="true" ${b.mature ? 'selected' : ''}>18+</option>
          </select>
        </div>
        <div class="dev-field">
          <label>Status (Frontend Visibility)</label>
          <select id="edit-book-available">
            <option value="true" ${isAvailable ? 'selected' : ''}>Available (Shown on Frontend)</option>
            <option value="false" ${!isAvailable ? 'selected' : ''}>Unavailable (Hidden on Frontend)</option>
          </select>
        </div>
      </div>
      <div class="dev-form-grid">
        <div class="dev-field">
          <label>Cover Image URL</label>
          <input type="text" id="edit-book-cover-url"
            value="${escapeBookAttr(currentCover.startsWith('data:') ? '' : currentCover)}"
            placeholder="https://... (leave blank to keep current)">
        </div>
        <div class="dev-field">
          <label>Or Upload New Cover Photo</label>
          <input type="file" id="edit-book-cover-file" accept="image/*">
        </div>
      </div>
      <div class="dev-field">
        <label>Rental Pricing Tiers (₱)</label>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(100px, 1fr)); gap:10px;">
          <div>
            <label style="font-size:0.7rem;">7 Days</label>
            <input type="number" id="edit-price-7d" value="${getTierPrice(7, 85)}" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">15 Days</label>
            <input type="number" id="edit-price-15d" value="${getTierPrice(15, 150)}" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">30 Days</label>
            <input type="number" id="edit-price-30d" value="${getTierPrice(30, 250)}" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">60 Days</label>
            <input type="number" id="edit-price-60d" value="${getTierPrice(60, 450)}" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">90 Days</label>
            <input type="number" id="edit-price-90d" value="${getTierPrice(90, 600)}" min="1" step="0.01" required style="width:100%;">
          </div>
        </div>
      </div>
      <div class="dev-field">
        <label>Book Description</label>
        <textarea id="edit-book-desc" rows="3" required placeholder="Brief summary of the book...">${escapeBookHTML(b.desc || '')}</textarea>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:18px; flex-wrap:wrap;">
        <button type="button" class="tbl-btn danger" style="padding:8px 14px; font-size:0.8rem;" onclick="deleteBackendBook('${escapeBookAttr(cleanId)}')">
          Delete Book
        </button>
        <div style="display:flex; gap:10px;">
          <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
          <button type="submit" class="dev-btn primary">Save Changes</button>
        </div>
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
  const author = document.getElementById('edit-book-author').value.trim();
  const genre = document.getElementById('edit-book-genre').value;
  const published = document.getElementById('edit-book-published').value.trim() || 'N/A';
  const mature = document.getElementById('edit-book-mature').value === 'true';
  const available = document.getElementById('edit-book-available').value === 'true';
  const desc = document.getElementById('edit-book-desc').value.trim();
  const urlInput = document.getElementById('edit-book-cover-url').value.trim();
  const fileInput = document.getElementById('edit-book-cover-file');

  let finalCover =
    existing.cover ||
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

  if (fileInput && fileInput.files && fileInput.files[0]) {
    finalCover = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(finalCover);
      reader.readAsDataURL(fileInput.files[0]);
    });
  } else if (urlInput) {
    finalCover = urlInput;
  }

  const pricing = [
    { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('edit-price-7d').value) || 85 },
    { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('edit-price-15d').value) || 150 },
    { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('edit-price-30d').value) || 250 },
    { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('edit-price-60d').value) || 450 },
    { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('edit-price-90d').value) || 600 }
  ];

  books[targetIdx] = {
    ...existing,
    title,
    author,
    genre,
    category: genre,
    published,
    mature,
    available,
    cover: finalCover,
    desc,
    pricing
  };

  await persistBackendBooks(books);
  if (typeof syncAuthorFromBook === 'function') {
    await syncAuthorFromBook(author);
  }
  closeDevModal();
  renderActiveDevTab();
};

/* ================= ADD NEW BOOK MODAL (USED BY BOOK UPLOAD TAB) ================= */
window.openUploadBookModal = function () {
  const allBooks = getAllBackendBooks();
  const genres = getAllAvailableGenres(allBooks);
  const nextNum = allBooks.length + 1;
  const nextBookId = `BK-${String(nextNum).padStart(3, '0')}`;

  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Upload New Book (${nextBookId})</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form onsubmit="submitNewUploadedBook(event)">
      <div class="dev-form-grid">
        <div class="dev-field">
          <label>Title Book</label>
          <input type="text" id="new-book-title" required placeholder="Enter book title">
        </div>
        <div class="dev-field">
          <label>Author Full Name</label>
          <input type="text" id="new-book-author" required placeholder="e.g., Nick Joaquin">
        </div>
      </div>
      <div class="dev-form-grid">
        ${buildGenreFieldWithInlineCategory('new-book-genre', genres)}
        <div class="dev-field">
          <label>Published Year</label>
          <input type="text" id="new-book-published" placeholder="e.g., 1972">
        </div>
      </div>
      <div class="dev-form-grid">
        <div class="dev-field">
          <label>Cover Image URL (or upload file on right)</label>
          <input type="text" id="new-book-cover-url" placeholder="https://...">
        </div>
        <div class="dev-field">
          <label>Upload Cover Photo File</label>
          <input type="file" id="new-book-cover-file" accept="image/*">
        </div>
      </div>
      <div class="dev-field">
        <label>Rental Pricing Tiers (₱)</label>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(100px, 1fr)); gap:10px;">
          <div>
            <label style="font-size:0.7rem;">7 Days</label>
            <input type="number" id="price-7d" value="85" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">15 Days</label>
            <input type="number" id="price-15d" value="150" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">30 Days</label>
            <input type="number" id="price-30d" value="250" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">60 Days</label>
            <input type="number" id="price-60d" value="450" min="1" step="0.01" required style="width:100%;">
          </div>
          <div>
            <label style="font-size:0.7rem;">90 Days</label>
            <input type="number" id="price-90d" value="600" min="1" step="0.01" required style="width:100%;">
          </div>
        </div>
      </div>
      <div class="dev-field">
        <label>Target Audience</label>
        <select id="new-book-mature">
          <option value="false">All Age (General Patronage)</option>
          <option value="true">18+ (Adults Only)</option>
        </select>
      </div>
      <div class="dev-field">
        <label>Book Description</label>
        <textarea id="new-book-desc" rows="3" required placeholder="Brief summary of the book..."></textarea>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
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
  const author = document.getElementById('new-book-author').value.trim();
  const genre = document.getElementById('new-book-genre').value;
  const published = document.getElementById('new-book-published').value.trim() || 'N/A';
  const mature = document.getElementById('new-book-mature').value === 'true';
  const desc = document.getElementById('new-book-desc').value.trim();
  const urlInput = document.getElementById('new-book-cover-url').value.trim();
  const fileInput = document.getElementById('new-book-cover-file');

  let finalCover =
    urlInput ||
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

  if (fileInput && fileInput.files && fileInput.files[0]) {
    finalCover = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(finalCover);
      reader.readAsDataURL(fileInput.files[0]);
    });
  }

  const maxId = books.reduce((max, b, i) => {
    const num =
      parseInt(
        String(b.bookId || b.id || i + 1)
          .replace(/\D/g, '')
          .replace(/^1000*/, ''),
        10
      ) || i + 1;
    return Math.max(max, num);
  }, 0);

  const nextIdNum = maxId + 1;
  const nextBookId = `BK-${String(nextIdNum).padStart(3, '0')}`;
  const pricing = [
    { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('price-7d').value) || 85 },
    { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('price-15d').value) || 150 },
    { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('price-30d').value) || 250 },
    { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('price-60d').value) || 450 },
    { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('price-90d').value) || 600 }
  ];

  const newBook = {
    id: nextIdNum,
    bookId: nextBookId,
    title,
    author,
    genre,
    category: genre,
    published,
    mature,
    available: true,
    cover: finalCover,
    desc,
    pricing,
    uploadedAt: new Date().toISOString()
  };

  books.push(newBook);
  await persistBackendBooks(books);
  if (typeof syncAuthorFromBook === 'function') {
    await syncAuthorFromBook(author);
  }
  closeDevModal();
  renderActiveDevTab();
};