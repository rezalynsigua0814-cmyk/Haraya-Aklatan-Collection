// frontend/current-reads.js
// Synchronizes Active vs. Expired rentals by exact date & time and renders Current Reads on the Home Page

window.syncRentalExpirations = function () {
  const now = Date.now();

  // 1. Check global system orders for expired rentals (exact date & time)
  if (typeof getOrders === 'function' && typeof saveOrders === 'function') {
    const orders = getOrders();
    let changed = false;
    orders.forEach(o => {
      const isActive = String(o.status || 'Active').toLowerCase() === 'active';
      const expired = typeof window.isOrderExpired === 'function'
        ? window.isOrderExpired(o, now)
        : (o.expiresAt ? now >= o.expiresAt : false);

      if (isActive && expired) {
        o.status = 'Expired';
        changed = true;
      }
    });
    if (changed) {
      saveOrders(orders);
    }
  }

  // 2. Check userLib.rentals and deduplicate: if a book is actively rented, remove older expired entries for that book
  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    const activeBookKeys = new Set();
    userLib.rentals.forEach(r => {
      if (r.expiresAt > now && r.bookId) {
        activeBookKeys.add(String(r.bookId).toUpperCase());
      }
    });

    const seenActive = new Set();
    const seenExpired = new Set();
    const cleaned = [];

    userLib.rentals.forEach(r => {
      const key = String(r.bookId || '').toUpperCase();
      if (!key) return;
      if (r.expiresAt > now) {
        if (!seenActive.has(key)) {
          seenActive.add(key);
          cleaned.push(r);
        }
      } else {
        if (!activeBookKeys.has(key) && !seenExpired.has(key)) {
          seenExpired.add(key);
          cleaned.push(r);
        }
      }
    });

    userLib.rentals = cleaned;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}
  }
};

function resolveCurrentUserCustomerId() {
  const username = sessionStorage.getItem('loggedInUser') || '';
  const allUsers = typeof getRegisteredUsers === 'function'
    ? getRegisteredUsers()
    : JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
  const backups = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
  const combinedUsers = [...backups, ...allUsers];
  const currentUser = combinedUsers.find(
    u => u && u.username && u.username.toLowerCase() === username.toLowerCase()
  );

  return currentUser
    ? String(currentUser.customerId || currentUser.userId || '').trim().toUpperCase()
    : String(sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
}

window.getActiveRentedBooksForUser = function (allAllowedBooks) {
  syncRentalExpirations();
  const myCustomerId = resolveCurrentUserCustomerId();
  const orders = typeof getOrders === 'function' ? getOrders() : [];
  const now = Date.now();
  const activeBookIds = new Set();

  if (myCustomerId) {
    orders.forEach(o => {
      const orderCustId = String(o.customerId || '').trim().toUpperCase();
      const status = String(o.status || 'Active').toLowerCase();
      const notExpired = typeof window.isOrderExpired === 'function'
        ? !window.isOrderExpired(o, now)
        : true;

      if (orderCustId === myCustomerId && status === 'active' && notExpired && o.bookId) {
        activeBookIds.add(String(o.bookId).trim().toUpperCase());
      }
    });
  }

  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    userLib.rentals.forEach(r => {
      if (r.expiresAt > now && r.bookId) {
        activeBookIds.add(String(r.bookId).trim().toUpperCase());
      }
    });
  }

  return allAllowedBooks.filter(b => {
    const bkId = String(b.bookId || '').trim().toUpperCase();
    const numId = String(b.id || '').trim().toUpperCase();
    const cleanBk = typeof getCleanBookId === 'function' ? getCleanBookId(b) : bkId;
    return activeBookIds.has(bkId) || activeBookIds.has(numId) || activeBookIds.has(cleanBk);
  });
};

window.getExpiredRentedBooksForUser = function (allAllowedBooks) {
  syncRentalExpirations();
  const activeBooks = getActiveRentedBooksForUser(allAllowedBooks);
  const activeKeys = new Set();

  activeBooks.forEach(b => {
    if (b.bookId) activeKeys.add(String(b.bookId).trim().toUpperCase());
    if (b.id !== undefined) activeKeys.add(String(b.id).trim().toUpperCase());
    if (typeof getCleanBookId === 'function') activeKeys.add(getCleanBookId(b));
  });

  const myCustomerId = resolveCurrentUserCustomerId();
  const expiredBookIds = new Set();
  const now = Date.now();
  const orders = typeof getOrders === 'function' ? getOrders() : [];

  if (myCustomerId) {
    orders.forEach(o => {
      const orderCustId = String(o.customerId || '').trim().toUpperCase();
      const status = String(o.status || 'Active').toLowerCase();
      const isExpiredOrder =
        status === 'expired' ||
        status === 'overdue' ||
        (typeof window.isOrderExpired === 'function' && window.isOrderExpired(o, now));

      if (orderCustId === myCustomerId && isExpiredOrder && o.bookId) {
        expiredBookIds.add(String(o.bookId).trim().toUpperCase());
      }
    });
  }

  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    userLib.rentals.forEach(r => {
      if (r.expiresAt <= now && r.bookId) {
        expiredBookIds.add(String(r.bookId).trim().toUpperCase());
      }
    });
  }

  // Exclude any book that has been re-rented (currently in Active Rentals / Current Reads)
  return allAllowedBooks.filter(b => {
    const bkId = String(b.bookId || '').trim().toUpperCase();
    const numId = String(b.id || '').trim().toUpperCase();
    const cleanBk = typeof getCleanBookId === 'function' ? getCleanBookId(b) : bkId;
    if (activeKeys.has(bkId) || activeKeys.has(numId) || activeKeys.has(cleanBk)) {
      return false;
    }
    return expiredBookIds.has(bkId) || expiredBookIds.has(numId) || expiredBookIds.has(cleanBk);
  });
};

window.renderCurrentReadsSection = function (allAllowedBooks) {
  const activeBooks = getActiveRentedBooksForUser(allAllowedBooks);
  let html = `
    <div class="section-header-row">
      <div class="section-title-group">
        <div class="section-heading">Current Reads</div>
        <div class="section-subtitle">Your active book rentals</div>
      </div>
      ${activeBooks.length > 0 ? `
        <div class="section-controls">
          <button class="scroll-arrow-btn" onclick="scrollContainer('current-reads-scroll', -252)">❮</button>
          <button class="scroll-arrow-btn" onclick="scrollContainer('current-reads-scroll', 252)">❯</button>
        </div>
      ` : ''}
    </div>
  `;

  if (!activeBooks.length) {
    html += `<p style="color: #bfa181; padding: 12px 0 22px; font-size: 0.9rem;">You have no active book rentals right now.</p>`;
  } else {
    html += `
      <div class="horizontal-scroll" id="current-reads-scroll">
        ${activeBooks.map(b => buildBookCardHTML(b, 'Active Rent', 'Read ↗')).join('')}
      </div>
    `;
  }
  return html;
};