// frontend/current-reads.js
// Synchronizes Active vs. Expired rentals by exact date & time, sends 1-day-before
// expiration alerts + enables early Re-Rent within 24 hours of expiry, and renders Current Reads

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function resolveRentalExpiresAtMs(orderOrRental, now) {
  if (!orderOrRental) return NaN;
  const rawExp = orderOrRental.expiresAt;
  if (typeof rawExp === 'number' && !isNaN(rawExp)) return rawExp;
  if (typeof rawExp === 'string' && rawExp.trim()) {
    const parsed = new Date(rawExp).getTime();
    if (!isNaN(parsed)) return parsed;
  }
  const baseMs = new Date(
    orderOrRental.rentedAt || orderOrRental.createdAt || orderOrRental.date || now
  ).getTime();
  const days = Number(orderOrRental.days || orderOrRental.durationDays || 7);
  if (!isNaN(baseMs) && days > 0) {
    return baseMs + days * ONE_DAY_MS;
  }
  return NaN;
}

function notifyExpiringWithin24Hours(orderId, bookTitle, expiresAtMs) {
  const alertKey = `haraya_exp_24h_alert_${sessionStorage.getItem('loggedInUser') || ''}_${orderId}`;
  try {
    if (localStorage.getItem(alertKey) === '1') return;
    localStorage.setItem(alertKey, '1');
  } catch (e) {}

  const msg = `"${bookTitle}" will expire in less than 1 day (${new Date(expiresAtMs).toLocaleString('en-PH')}). You can re-rent it now before it expires.`;

  if (typeof window.addUserNotification === 'function') {
    window.addUserNotification({
      title: 'Rental Expiring in 1 Day',
      message: msg,
      type: 'expiration'
    });
  } else if (typeof window.pushNotification === 'function') {
    window.pushNotification('Rental Expiring in 1 Day', msg);
  } else {
    try {
      const nKey = `haraya_notifications_${sessionStorage.getItem('loggedInUser') || ''}`;
      const existing = JSON.parse(localStorage.getItem(nKey) || '[]');
      const arr = Array.isArray(existing) ? existing : [];
      arr.unshift({
        id: `exp24-${orderId}`,
        title: 'Rental Expiring in 1 Day',
        message: msg,
        read: false,
        createdAt: new Date().toISOString()
      });
      localStorage.setItem(nKey, JSON.stringify(arr));
    } catch (e) {}
  }

  if (typeof updateNotifBadge === 'function') updateNotifBadge();
  if (typeof updateSideNavIndicators === 'function') updateSideNavIndicators();
}

window.isRentalWithin24HoursOfExpiry = function (bookOrOrder) {
  const now = Date.now();
  const expMs = resolveRentalExpiresAtMs(bookOrOrder, now);
  if (isNaN(expMs)) return false;
  const remaining = expMs - now;
  return remaining > 0 && remaining <= ONE_DAY_MS;
};

window.syncRentalExpirations = function () {
  const now = Date.now();
  const myCustomerId = resolveCurrentUserCustomerId();

  // 1. Check global system orders for expired rentals & 24-hour pre-expiration alerts
  if (typeof getOrders === 'function' && typeof saveOrders === 'function') {
    const orders = getOrders();
    let changed = false;
    orders.forEach(o => {
      const expMs = resolveRentalExpiresAtMs(o, now);
      const isActive = String(o.status || 'Active').toLowerCase() === 'active';
      const expired = typeof window.isOrderExpired === 'function'
        ? window.isOrderExpired(o, now)
        : (!isNaN(expMs) && now >= expMs);

      if (isActive && expired) {
        o.status = 'Expired';
        changed = true;
      } else if (isActive && !expired && !isNaN(expMs) && expMs - now <= ONE_DAY_MS) {
        const orderCustId = String(o.customerId || o.userId || '').trim().toUpperCase();
        if (!myCustomerId || orderCustId === myCustomerId) {
          notifyExpiringWithin24Hours(
            o.orderId || o.id || `${o.bookId}_${expMs}`,
            o.bookTitle || o.title || 'Your rented book',
            expMs
          );
        }
      }
    });
    if (changed) {
      saveOrders(orders);
    }
  }

  // 2. Check userLib.rentals, notify within 24h, and deduplicate active vs. expired entries
  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    const activeBookKeys = new Set();
    userLib.rentals.forEach(r => {
      const expMs = resolveRentalExpiresAtMs(r, now);
      if (!isNaN(expMs) && expMs > now && r.bookId) {
        activeBookKeys.add(String(r.bookId).toUpperCase());
        if (expMs - now <= ONE_DAY_MS) {
          notifyExpiringWithin24Hours(
            r.orderId || r.id || `${r.bookId}_${expMs}`,
            r.bookTitle || r.title || 'Your rented book',
            expMs
          );
        }
      }
    });

    const seenActive = new Set();
    const seenExpired = new Set();
    const cleaned = [];

    userLib.rentals.forEach(r => {
      const key = String(r.bookId || '').toUpperCase();
      if (!key) return;
      const expMs = resolveRentalExpiresAtMs(r, now);
      if (!isNaN(expMs) && expMs > now) {
        if (!seenActive.has(key)) {
          seenActive.add(key);
          cleaned.push({ ...r, expiresAt: expMs });
        }
      } else {
        if (!activeBookKeys.has(key) && !seenExpired.has(key)) {
          seenExpired.add(key);
          cleaned.push({ ...r, expiresAt: expMs });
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
  const expiryByBookKey = new Map();

  if (myCustomerId) {
    orders.forEach(o => {
      const orderCustId = String(o.customerId || '').trim().toUpperCase();
      const status = String(o.status || 'Active').toLowerCase();
      const expMs = resolveRentalExpiresAtMs(o, now);
      const notExpired = typeof window.isOrderExpired === 'function'
        ? !window.isOrderExpired(o, now)
        : (isNaN(expMs) || now < expMs);

      if (orderCustId === myCustomerId && status === 'active' && notExpired && o.bookId) {
        const key = String(o.bookId).trim().toUpperCase();
        activeBookIds.add(key);
        if (!isNaN(expMs)) expiryByBookKey.set(key, expMs);
      }
    });
  }

  if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
    userLib.rentals.forEach(r => {
      const expMs = resolveRentalExpiresAtMs(r, now);
      if (!isNaN(expMs) && expMs > now && r.bookId) {
        const key = String(r.bookId).trim().toUpperCase();
        activeBookIds.add(key);
        expiryByBookKey.set(key, expMs);
      }
    });
  }

  return allAllowedBooks
    .filter(b => {
      const bkId = String(b.bookId || '').trim().toUpperCase();
      const numId = String(b.id || '').trim().toUpperCase();
      const cleanBk = typeof getCleanBookId === 'function' ? getCleanBookId(b) : bkId;
      return activeBookIds.has(bkId) || activeBookIds.has(numId) || activeBookIds.has(cleanBk);
    })
    .map(b => {
      const bkId = String(b.bookId || '').trim().toUpperCase();
      const numId = String(b.id || '').trim().toUpperCase();
      const cleanBk = typeof getCleanBookId === 'function' ? getCleanBookId(b) : bkId;
      const expMs =
        expiryByBookKey.get(bkId) ||
        expiryByBookKey.get(numId) ||
        expiryByBookKey.get(cleanBk) ||
        resolveRentalExpiresAtMs(b, now);
      return {
        ...b,
        expiresAt: expMs,
        canReRentWithin24h: !isNaN(expMs) && (expMs - now) > 0 && (expMs - now) <= ONE_DAY_MS
      };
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
      const expMs = resolveRentalExpiresAtMs(r, now);
      if (!isNaN(expMs) && expMs <= now && r.bookId) {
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
        ${activeBooks.map(b => {
          const bookKey = String(b.bookId || b.id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const badge = b.canReRentWithin24h ? 'Expiring Soon' : 'Active Rent';
          if (!b.canReRentWithin24h) {
            return buildBookCardHTML(b, badge, 'Read ↗');
          }
          const authorKey = String(b.author || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const genreLabel = b.genre || b.category || 'General';
          return `
            <div class="book-card-ref" onclick="openBookDisplay('${bookKey}')">
              <div class="shelf-badge">${badge}</div>
              <div class="book-cover-frame">
                <img src="${b.cover || DEFAULT_COVER}" alt="${String(b.title || '').replace(/"/g, '"')}" class="book-cover-img" onerror="this.src='${DEFAULT_COVER}'">
              </div>
              <div class="card-title-text">${escapeSettingHTML(b.title)}</div>
              <div class="card-author-text" onclick="event.stopPropagation(); openReaderAuthorModal('${authorKey}')" title="View Author Profile" style="cursor:pointer;">by ${escapeSettingHTML(b.author)}</div>
              <div class="card-footer-info">
                <span class="card-subtag">${escapeSettingHTML(genreLabel)}</span>
                <button type="button" class="renew-quick-btn" onclick="event.stopPropagation(); if (typeof quickRenewRental === 'function') { quickRenewRental('${bookKey}', event); } else { openBookDisplay('${bookKey}'); }">Re-Rent ↻</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
  return html;
};
