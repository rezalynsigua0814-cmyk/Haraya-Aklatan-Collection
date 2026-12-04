// frontend/top-picks.js
// Calculates and renders the Top 15 books with a Rank Ribbon based on the number of customers who purchased

(function injectTopPicksRibbonStyles() {
  if (document.getElementById('top-picks-ribbon-styles')) return;
  const style = document.createElement('style');
  style.id = 'top-picks-ribbon-styles';
  style.textContent = `
    .top-rank-ribbon {
      position: absolute;
      top: 10px;
      left: 22px;
      z-index: 6;
      min-width: 52px;
      padding: 7px 10px 13px;
      background: linear-gradient(180deg, #d4af37 0%, #9a7418 100%);
      color: #120e0a;
      font-family: 'Montserrat', sans-serif;
      font-weight: 800;
      text-align: center;
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.85);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1.05;
      border-top: 2px solid rgba(255, 255, 255, 0.55);
      pointer-events: none;
    }

    .top-rank-ribbon .ribbon-top-word {
      font-size: 0.56rem;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      opacity: 0.9;
    }

    .top-rank-ribbon .ribbon-rank-num {
      font-size: 1rem;
      font-weight: 800;
      margin-top: 1px;
    }

    /* Gold (#1), Silver (#2), Bronze (#3), Classic Brown-Gold (#4-#15) */
    .top-rank-ribbon.rank-1 {
      background: linear-gradient(180deg, #ffe066 0%, #c8961e 100%);
      color: #111;
    }

    .top-rank-ribbon.rank-2 {
      background: linear-gradient(180deg, #f1f3f5 0%, #adb5bd 100%);
      color: #111;
    }

    .top-rank-ribbon.rank-3 {
      background: linear-gradient(180deg, #e6a972 0%, #a05a2c 100%);
      color: #111;
    }

    .top-rank-ribbon.rank-other {
      background: linear-gradient(180deg, #5c4033 0%, #2b1d16 100%);
      color: var(--accent-primary);
      border: 1px solid var(--accent-primary);
      border-bottom: none;
    }
  `;
  document.head.appendChild(style);
})();

window.getWebsiteRentalCounts = function (allAllowedBooks) {
  const catalog = Array.isArray(allAllowedBooks) && allAllowedBooks.length
    ? allAllowedBooks
    : (typeof getCatalog === 'function' ? getCatalog() : []);

  if (!catalog.length) return [];

  const bookStats = new Map();
  catalog.forEach(book => {
    const canonicalId = typeof getCleanBookId === 'function'
      ? getCleanBookId(book)
      : String(book.bookId || book.id).toUpperCase();
    bookStats.set(canonicalId, {
      book: book,
      customersSet: new Set(),
      seenOrderKeys: new Set(),
      totalOrders: 0
    });
  });

  function findBookStatEntry(rawBookId) {
    if (!rawBookId) return null;
    for (const entry of bookStats.values()) {
      const b = entry.book;
      const matched = typeof window.booksMatchId === 'function'
        ? window.booksMatchId(b, rawBookId)
        : (String(b.bookId || '').toUpperCase() === String(rawBookId).toUpperCase() ||
           String(b.id || '').toUpperCase() === String(rawBookId).toUpperCase());
      if (matched) return entry;
    }
    return null;
  }

  function registerPurchaseEvent(rawBookId, customerIdentifier, uniqueOrderRef) {
    const entry = findBookStatEntry(rawBookId);
    if (!entry) return;

    const custKey = String(customerIdentifier || 'GUEST').trim().toUpperCase();
    entry.customersSet.add(custKey);

    const refKey = uniqueOrderRef ? String(uniqueOrderRef).trim().toUpperCase() : `ORD_${custKey}_${ entry.totalOrders }`;
    if (!entry.seenOrderKeys.has(refKey)) {
      entry.seenOrderKeys.add(refKey);
      entry.totalOrders += 1;
    }
  }

  // 1. Global system orders (getOrders() / database.json / IndexedDB)
  const globalOrders = typeof getOrders === 'function' ? getOrders() : [];
  if (Array.isArray(globalOrders)) {
    globalOrders.forEach((o, idx) => {
      if (!o || !o.bookId) return;
      const custKey = o.customerId || o.username || `CUST_${idx}`;
      const orderRef = o.orderId || `GLOBAL_${custKey}_${o.bookId}_${o.date || idx}`;
      registerPurchaseEvent(o.bookId, custKey, orderRef);
    });
  }

  // 2. Cached global orders in localStorage
  ['haraya_orders_data', 'haraya_orders'].forEach(storageKey => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((o, idx) => {
            if (!o || !o.bookId) return;
            const custKey = o.customerId || o.username || `LS_CUST_${idx}`;
            const orderRef = o.orderId || `LS_ORD_${custKey}_${o.bookId}_${idx}`;
            registerPurchaseEvent(o.bookId, custKey, orderRef);
          });
        }
      }
    } catch (e) {}
  });

  // 3. All users' permanent transaction histories & libraries in localStorage
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

      if (key.startsWith('haraya_tx_history_')) {
        const userFromKey = key.replace('haraya_tx_history_', '');
        const txList = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(txList)) {
          txList.forEach((tx, idx) => {
            if (!tx || !tx.bookId) return;
            const custKey = tx.customerId || tx.username || userFromKey;
            const orderRef = tx.orderId || `TX_${custKey}_${tx.bookId}_${idx}`;
            registerPurchaseEvent(tx.bookId, custKey, orderRef);
          });
        }
      }

      if (key.startsWith('haraya_lib_')) {
        const userFromKey = key.replace('haraya_lib_', '');
        const libData = JSON.parse(localStorage.getItem(key) || '{}');
        if (libData && Array.isArray(libData.rentals)) {
          libData.rentals.forEach((r, idx) => {
            if (!r || !r.bookId) return;
            const orderRef = r.orderId || `LIB_${userFromKey}_${r.bookId}_${r.expiresAt || idx}`;
            registerPurchaseEvent(r.bookId, userFromKey, orderRef);
          });
        }
      }
    }
  } catch (e) {}

  // 4. Current active session library (userLib)
  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    const activeUser = sessionStorage.getItem('loggedInCustomerId') || sessionStorage.getItem('loggedInUser') || 'CURRENT_USER';
    userLib.rentals.forEach((r, idx) => {
      if (!r || !r.bookId) return;
      const orderRef = r.orderId || `SESSION_${activeUser}_${r.bookId}_${r.expiresAt || idx}`;
      registerPurchaseEvent(r.bookId, activeUser, orderRef);
    });
  }

  // Sort by number of unique customers who purchased (with totalOrders as tiebreaker), then take Top 15
  return Array.from(bookStats.values())
    .map(entry => ({
      book: entry.book,
      customerCount: entry.customersSet.size,
      count: entry.totalOrders
    }))
    .filter(item => item.customerCount > 0 || item.count > 0)
    .sort((a, b) => (b.customerCount - a.customerCount) || (b.count - a.count))
    .slice(0, 15);
};

function buildTopPickRibbonCardHTML(b, rankNumber) {
  const bookKey = String(b.bookId || b.id).replace(/'/g, "\\'");
  const genreLabel = b.genre || b.category || 'General';
  const coverUrl = b.cover || (typeof DEFAULT_COVER !== 'undefined' ? DEFAULT_COVER : 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400');
  const rankTierClass = rankNumber <= 3 ? `rank-${rankNumber}` : 'rank-other';

  return `
    <div class="book-card-ref" onclick="openBookDisplay('${bookKey}')">
      <div class="top-rank-ribbon ${rankTierClass}">
        <span class="ribbon-top-word">TOP</span>
        <span class="ribbon-rank-num">#${rankNumber}</span>
      </div>
      <div class="book-cover-frame">
        <img src="${coverUrl}" alt="${b.title}" class="book-cover-img" onerror="this.src='${coverUrl}'">
      </div>
      <div class="card-title-text">${b.title}</div>
      <div class="card-author-text">by ${b.author}</div>
      <div class="card-footer-info">
        <span class="card-subtag">${genreLabel}</span>
        <button class="card-action-btn" onclick="event.stopPropagation(); openBookDisplay('${bookKey}')">View ↗</button>
      </div>
    </div>
  `;
}

window.renderTopPicksSection = function (allAllowedBooks) {
  const top15Books = window.getWebsiteRentalCounts(allAllowedBooks);

  let html = `
    <div class="section-header-row">
      <div class="section-title-group">
        <div class="section-heading">Top Picks</div>
        <div class="section-subtitle">Top 15 most purchased books across the website</div>
      </div>
      ${top15Books.length > 0 ? `
        <div class="section-controls">
          <button class="scroll-arrow-btn" onclick="scrollContainer('top-picks-scroll', -252)">&#10094;</button>
          <button class="scroll-arrow-btn" onclick="scrollContainer('top-picks-scroll', 252)">&#10095;</button>
        </div>
      ` : ''}
    </div>
  `;

  if (!top15Books.length) {
    html += `<p style="color: #bfa181; padding: 12px 0 22px; font-size: 0.9rem;">No rented books recorded in the system yet.</p>`;
  } else {
    html += `
      <div class="horizontal-scroll" id="top-picks-scroll">
        ${top15Books.map((entry, idx) => buildTopPickRibbonCardHTML(entry.book, idx + 1)).join('')}
      </div>
    `;
  }

  return html;
};