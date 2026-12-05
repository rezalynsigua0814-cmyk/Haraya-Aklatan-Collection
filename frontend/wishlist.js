// frontend/wishlist.js
// Handles Wishlist Portal: universal Book ID matching, "Select Item" mode, Trash delete, and Rent bar below

let isWishlistSelectMode = false;
let selectedWishlistIds = new Set();

// Universal helper so '1', 'BK-001', and 'BK-100001' always match the same book
window.booksMatchId = function (book, targetId) {
  if (!book || targetId === undefined || targetId === null) return false;
  const rawTarget = String(targetId).trim().toUpperCase();
  const bkId = String(book.bookId || '').trim().toUpperCase();
  const numId = String(book.id !== undefined ? book.id : '').trim().toUpperCase();
  const cleanId = typeof getCleanBookId === 'function' ? getCleanBookId(book).toUpperCase() : '';

  if (rawTarget === bkId || rawTarget === numId || (cleanId && rawTarget === cleanId)) {
    return true;
  }

  const targetDigits = rawTarget.replace(/\D/g, '').replace(/^1000*/, '') || rawTarget.replace(/\D/g, '');
  const bookDigits = (bkId.replace(/\D/g, '').replace(/^1000*/, '') || numId.replace(/\D/g, ''));
  return Boolean(targetDigits && bookDigits && targetDigits === bookDigits);
};

window.resolveWishlistBooks = function () {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.wishlist)) {
        userLib.wishlist = parsed.wishlist;
      }
    }
  } catch (e) {}

  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const allowed = catalog.filter(b => (typeof isAllowedForAge === 'function' ? isAllowedForAge(b) : true));
  const wishIds = Array.isArray(userLib.wishlist) ? userLib.wishlist : [];

  const matched = [];
  const seen = new Set();

  wishIds.forEach(wId => {
    const found = allowed.find(b => window.booksMatchId(b, wId));
    if (found) {
      const key = String(found.bookId || found.id).toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        matched.push(found);
      }
    }
  });

  return matched;
};

function cleanWishlistAgainstActiveRentals() {
  if (typeof userLib === 'undefined' || !Array.isArray(userLib.wishlist)) return;
  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const activeBooks = typeof getActiveRentedBooksForUser === 'function'
    ? getActiveRentedBooksForUser(catalog)
    : [];

  if (!activeBooks.length) return;

  const beforeLen = userLib.wishlist.length;
  userLib.wishlist = userLib.wishlist.filter(
    wId => !activeBooks.some(ab => window.booksMatchId(ab, wId))
  );

  if (userLib.wishlist.length !== beforeLen) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}
  }
}

window.toggleWishlistSelectMode = function () {
  isWishlistSelectMode = !isWishlistSelectMode;
  if (!isWishlistSelectMode) {
    selectedWishlistIds.clear();
  }
  renderWishlistPage();
};

window.toggleWishlistCardCheck = function (bookKey, event) {
  if (event) event.stopPropagation();

  if (!isWishlistSelectMode) {
    openBookDisplay(bookKey);
    return;
  }

  const keyStr = String(bookKey);
  if (selectedWishlistIds.has(keyStr)) {
    selectedWishlistIds.delete(keyStr);
  } else {
    const maxLimit = typeof MAX_BOOKS_PER_ORDER !== 'undefined' ? MAX_BOOKS_PER_ORDER : 5;
    if (selectedWishlistIds.size >= maxLimit) {
      alert(`You can only rent up to ${maxLimit} books per order.`);
      return;
    }
    selectedWishlistIds.add(keyStr);
  }

  renderWishlistPage();
};

window.deleteSelectedWishlistItems = function () {
  if (selectedWishlistIds.size === 0) return;

  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const selectedBookObjs = Array.from(selectedWishlistIds)
    .map(k => catalog.find(b => window.booksMatchId(b, k)))
    .filter(Boolean);

  if (Array.isArray(userLib.wishlist)) {
    userLib.wishlist = userLib.wishlist.filter(
      wId => !selectedBookObjs.some(b => window.booksMatchId(b, wId)) && !selectedWishlistIds.has(String(wId))
    );
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
  } catch (e) {}

  selectedWishlistIds.clear();
  renderWishlistPage();
};

window.rentSelectedWishlistItems = function () {
  if (selectedWishlistIds.size === 0) return;

  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const chosenBooks = Array.from(selectedWishlistIds)
    .map(id => catalog.find(b => window.booksMatchId(b, id)))
    .filter(Boolean);

  if (!chosenBooks.length) return;

  selectedWishlistIds.clear();
  isWishlistSelectMode = false;

  if (typeof openOrderSummaryWithBooks === 'function') {
    openOrderSummaryWithBooks(chosenBooks);
  }
};

window.renderWishlistPage = function () {
  const container = document.getElementById('dynamic-content');
  if (!container) return;

  cleanWishlistAgainstActiveRentals();
  const wishBooks = window.resolveWishlistBooks();
  const selectedCount = selectedWishlistIds.size;

  container.innerHTML = `
    <div class="section-header-row">
      <div class="section-title-group">
        <div class="section-heading">Wishlist (To Rent)</div>
        <div class="section-subtitle">
          ${isWishlistSelectMode ? `${selectedCount} item${selectedCount === 1 ? '' : 's'} selected` : `${wishBooks.length} saved title${wishBooks.length === 1 ? '' : 's'}`}
        </div>
      </div>

      <!-- TOP CONTROLS: SELECT ITEM & TRASH ICON -->
      <div class="section-controls">
        ${wishBooks.length > 0 ? `
          <button type="button" class="wishlist-select-toggle-btn ${isWishlistSelectMode ? 'active' : ''}" onclick="toggleWishlistSelectMode()">
            ${isWishlistSelectMode ? 'Cancel Select' : '☑ Select Item'}
          </button>
        ` : ''}

        ${isWishlistSelectMode && selectedCount > 0 ? `
          <button type="button" class="wishlist-trash-btn" onclick="deleteSelectedWishlistItems()" title="Remove Selected from Wishlist" aria-label="Remove Selected">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
          </button>
        ` : ''}
      </div>
    </div>

    ${!wishBooks.length
      ? `<p style="color: #bfa181; padding: 20px 0;">Your wishlist is currently empty. Click any book on the Home page and select "+ Add to Wishlist".</p>`
      : `
        <div class="books-full-grid">
          ${wishBooks.map(b => {
            const bookKey = String(b.bookId || b.id);
            const isChecked = selectedWishlistIds.has(bookKey);
            const genreLabel = b.genre || b.category || 'General';
            const coverUrl = b.cover || DEFAULT_COVER;

            return `
              <div class="book-card-ref ${isChecked ? 'wishlist-checked-card' : ''}"
                onclick="toggleWishlistCardCheck('${bookKey.replace(/'/g, "\\'")}', event)">
                
                ${isWishlistSelectMode ? `
                  <div class="wishlist-check-box ${isChecked ? 'checked' : ''}"
                    onclick="toggleWishlistCardCheck('${bookKey.replace(/'/g, "\\'")}', event)">
                    ${isChecked ? '✓' : ''}
                  </div>
                ` : `<div class="shelf-badge">Wishlist</div>`}

                <div class="book-cover-frame">
                  <img src="${coverUrl}" alt="${b.title}" class="book-cover-img" onerror="this.src='${DEFAULT_COVER}'">
                </div>
                <div class="card-title-text">${b.title}</div>
                <div class="card-author-text">by ${b.author}</div>
                <div class="card-footer-info">
                  <span class="card-subtag">${genreLabel}</span>
                  <button class="card-action-btn" onclick="event.stopPropagation(); ${isWishlistSelectMode ? `toggleWishlistCardCheck('${bookKey.replace(/'/g, "\\'")}', event)` : `openBookDisplay('${bookKey.replace(/'/g, "\\'")}')`}">
                    ${isWishlistSelectMode ? (isChecked ? 'Selected ✓' : 'Select') : 'View ↗'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- BOTTOM RENT BAR (BELOW WISHLIST GRID) -->
        ${isWishlistSelectMode ? `
          <div class="wishlist-bottom-rent-bar">
            <div class="wishlist-bottom-info">
              <span>Selected Books to Rent:</span>
              <strong>${selectedCount} Item${selectedCount === 1 ? '' : 's'}</strong>
            </div>
            <button type="button" class="form-btn wishlist-bottom-rent-btn"
              onclick="rentSelectedWishlistItems()" ${selectedCount === 0 ? 'disabled' : ''}>
              Rent Selected (${selectedCount})
            </button>
          </div>
        ` : ''}
      `
    }
  `;
};
