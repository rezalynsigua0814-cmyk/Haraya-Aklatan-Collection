// backend/orders.js
// Order Section split into 2 internal sub-portals:
// 1. Rental Orders (Search, Filters, Matching Buyers, Website Total Revenue, Orders Table)
// 2. Uploader Payouts (Dedicated 90% Customer Uploader Payout Record, 10% Website Share, & Batch Settlement Tracking)
// Revenue Rule: Developer-uploaded books -> 100% Total Revenue | Customer-uploaded books -> 10% Total Revenue / 90% Uploader Payout

const ORDER_STATE = {
  activeSubPortal: 'ORDERS', // 'ORDERS' | 'PAYOUTS'
  search: '',
  payoutSearch: '',
  statusLevel: 'OFF', // 'OFF' | 'ALL' | 'ACTIVE' | 'EXPIRED'
  countValue: '',
  countMode: 'EXACT', // 'EXACT' | 'MIN' | 'MAX'
  countBasis: 'TOTAL', // 'TOTAL' | 'UNIQUE'
  selectedBuyerKey: ''
};

function isOrdersWiped() {
  try {
    return (
      localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
      Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
    );
  } catch (e) {
    return false;
  }
}

(function injectOrdersStyles() {
  if (document.getElementById('backend-orders-finder-styles')) return;
  const style = document.createElement('style');
  style.id = 'backend-orders-finder-styles';
  style.textContent = `
    .order-portal-tabs {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 18px;
      padding-bottom: 14px;
      border-bottom: 1px solid rgba(140, 98, 57, 0.45);
      flex-wrap: wrap;
    }
    .order-portal-tab-btn {
      background: rgba(24, 19, 15, 0.95);
      border: 1px solid var(--border-brown);
      color: var(--text-muted);
      padding: 9px 18px;
      border-radius: 8px;
      font-family: 'Montserrat', sans-serif;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s ease;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .order-portal-tab-btn:hover {
      background: var(--btn-brown-hover);
      color: var(--text-cream);
      border-color: var(--text-cream);
    }
    .order-portal-tab-btn.active {
      background: var(--btn-brown);
      border-color: var(--text-cream);
      color: var(--text-cream);
      box-shadow: 0 0 12px var(--accent-glow);
    }
    .order-filter-strip {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 4px 0 16px;
      margin-bottom: 18px;
      border-bottom: 1px solid rgba(140, 98, 57, 0.35);
    }
    .order-filter-fields {
      display: flex;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 12px;
    }
    .order-filter-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .order-filter-group label {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: var(--text-muted);
    }
    .order-filter-group .dev-select,
    .order-filter-group .order-count-input,
    .order-filter-strip .dev-btn {
      height: 36px;
      box-sizing: border-box;
    }
    .order-count-input {
      width: 96px;
      background: rgba(28, 22, 18, 0.95);
      border: 1px solid var(--border-brown);
      border-radius: 6px;
      padding: 0 10px;
      color: var(--text-cream);
      font-family: 'Montserrat', sans-serif;
      font-size: 0.82rem;
      font-weight: 600;
      outline: none;
      color-scheme: dark;
    }
    .order-count-input:focus {
      border-color: var(--text-cream);
      box-shadow: 0 0 8px var(--accent-glow);
    }
    .order-count-input::placeholder {
      color: #8a7868;
      font-weight: 500;
    }
    .buyer-summary-section {
      margin-bottom: 24px;
      padding-bottom: 18px;
      border-bottom: 1px solid rgba(140, 98, 57, 0.4);
    }
    .buyer-summary-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 10px;
    }
    .buyer-summary-title {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text-cream);
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .buyer-rule-pill {
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--text-muted);
      background: rgba(38, 29, 23, 0.9);
      border: 1px solid rgba(140, 98, 57, 0.55);
      padding: 3px 9px;
      border-radius: 999px;
    }
    .buyer-book-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .buyer-book-tag {
      font-size: 0.72rem;
      color: #e6ddd1;
      background: rgba(34, 26, 20, 0.95);
      border: 1px solid rgba(140, 98, 57, 0.45);
      border-radius: 4px;
      padding: 2px 7px;
      white-space: nowrap;
    }
    .buyer-active-filter-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #7ee276;
      background: rgba(75, 181, 67, 0.14);
      border: 1px solid var(--status-ok);
      border-radius: 999px;
      padding: 3px 10px;
      cursor: pointer;
    }
    .buyer-active-filter-chip:hover {
      background: rgba(75, 181, 67, 0.25);
    }
    .tbl-btn.active-filter {
      background: rgba(75, 181, 67, 0.18);
      border-color: var(--status-ok);
      color: #7ee276;
    }
    .revenue-summary-pills {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .rev-pill {
      font-size: 0.78rem;
      color: var(--text-muted);
      background: rgba(28, 22, 18, 0.95);
      border: 1px solid var(--border-brown);
      padding: 5px 12px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .rev-pill strong {
      color: var(--text-cream);
    }
    .rev-pill.web-rev {
      border-color: rgba(75, 181, 67, 0.65);
    }
    .rev-pill.web-rev strong {
      color: #7ee276;
    }
    .rev-pill.payout-rev {
      border-color: rgba(217, 130, 43, 0.65);
    }
    .rev-pill.payout-rev strong {
      color: #f3b169;
    }
    .order-split-sub {
      font-size: 0.7rem;
      color: var(--text-muted);
      margin-top: 2px;
      line-height: 1.35;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
})();

function escOrderHTML(str) {
  if (window.DEV_COMMON && typeof window.DEV_COMMON.escHTML === 'function') {
    return window.DEV_COMMON.escHTML(str);
  }
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escOrderAttr(str) {
  if (window.DEV_COMMON && typeof window.DEV_COMMON.escAttr === 'function') {
    return window.DEV_COMMON.escAttr(str);
  }
  const AMP = String.fromCharCode(38);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, AMP + 'amp;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/'/g, AMP + '#39;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;');
}

function isDevOrder(order) {
  if (!order) return false;
  if (typeof window.isDeveloperAccount === 'function') {
    if (
      window.isDeveloperAccount(order.username) ||
      window.isDeveloperAccount(order.customerName) ||
      window.isDeveloperAccount(order.customerId)
    ) {
      return true;
    }
  }
  const cid = String(order.customerId || '').trim().toUpperCase();
  const uname = String(order.username || '').trim().toLowerCase();
  return (
    cid === 'DEV-CUST' ||
    cid.startsWith('DEV-') ||
    uname.startsWith('@dev') ||
    uname.startsWith('dev ')
  );
}

function normalizeOrderBookId(rawId, fallbackIdx = 0) {
  const str = String(rawId || '').trim();
  const m = str.match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) return `BK-${String(n).padStart(3, '0')}`;
  }
  return str ? str.toUpperCase() : `BK-${String(fallbackIdx + 1).padStart(3, '0')}`;
}

function orderStartMs(order) {
  if (!order) return 0;
  if (typeof order.startAt === 'number' && !isNaN(order.startAt)) {
    return order.startAt;
  }
  const raw = order.startAt || order.rawDate || order.date;
  if (!raw) return 0;
  const str = String(raw).trim();
  const isoOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (isoOnly) {
    return new Date(
      parseInt(isoOnly[1], 10),
      parseInt(isoOnly[2], 10) - 1,
      parseInt(isoOnly[3], 10)
    ).getTime();
  }
  const parsed = new Date(str).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

function buyerKeyOf(order) {
  const cid = String(order.customerId || '').trim().toUpperCase();
  if (cid) return cid;
  const uname = String(order.username || '').replace(/^@/, '').trim().toLowerCase();
  if (uname) return `USER:${uname}`;
  return `NAME:${String(order.customerName || 'CUSTOMER').trim().toLowerCase()}`;
}

function bookKeyOf(order) {
  return String(order.bookId || order.bookTitle || '').trim().toUpperCase();
}

function isActiveOrder(order) {
  return String((order && order.status) || '').toUpperCase() === 'ACTIVE';
}

function pickUniqueOrders(ordersList) {
  const chosen = new Map();
  ordersList.forEach((ord) => {
    const key = `${buyerKeyOf(ord)}__${bookKeyOf(ord)}`;
    const prev = chosen.get(key);
    if (!prev) {
      chosen.set(key, ord);
      return;
    }
    const ordActive = isActiveOrder(ord) ? 1 : 0;
    const prevActive = isActiveOrder(prev) ? 1 : 0;
    if (ordActive !== prevActive) {
      if (ordActive > prevActive) chosen.set(key, ord);
      return;
    }
    if (orderStartMs(ord) > orderStartMs(prev)) {
      chosen.set(key, ord);
    }
  });
  return Array.from(chosen.values()).sort((a, b) => {
    const diff = orderStartMs(b) - orderStartMs(a);
    if (diff !== 0) return diff;
    return String(b.orderId || '').localeCompare(String(a.orderId || ''), undefined, {
      numeric: true
    });
  });
}

function findMatchingBuyers(ordersList, targetNum, mode, basis) {
  const pool = basis === 'UNIQUE' ? pickUniqueOrders(ordersList) : ordersList;
  const map = new Map();
  pool.forEach((ord) => {
    const bKey = buyerKeyOf(ord);
    const bkKey = bookKeyOf(ord);
    if (!map.has(bKey)) {
      map.set(bKey, {
        key: bKey,
        customerId: ord.customerId || 'N/A',
        customerName: ord.customerName || 'Customer',
        username: ord.username || '',
        totalRentals: 0,
        uniqueBooks: new Set(),
        titles: [],
        totalSpent: 0,
        uniqueSpent: 0,
        latestMs: 0
      });
    }
    const row = map.get(bKey);
    const amt = Number(ord.totalAmount) || 0;
    row.totalRentals += 1;
    row.totalSpent += amt;
    if (!row.uniqueBooks.has(bkKey)) {
      row.uniqueBooks.add(bkKey);
      row.uniqueSpent += amt;
      if (ord.bookTitle && !row.titles.includes(ord.bookTitle)) {
        row.titles.push(ord.bookTitle);
      }
    }
    const ms = orderStartMs(ord);
    if (ms > row.latestMs) row.latestMs = ms;
  });
  return Array.from(map.values())
    .map((row) => ({
      ...row,
      uniqueCount: row.uniqueBooks.size,
      metric: basis === 'UNIQUE' ? row.uniqueBooks.size : row.totalRentals,
      spentDisplay: basis === 'UNIQUE' ? row.uniqueSpent : row.totalSpent
    }))
    .filter((row) => {
      if (mode === 'MIN') return row.metric >= targetNum;
      if (mode === 'MAX') return row.metric <= targetNum;
      return row.metric === targetNum;
    })
    .sort((a, b) => b.metric - a.metric || b.latestMs - a.latestMs);
}

function buildUploaderPayoutRecords(ordersList) {
  const map = new Map();
  ordersList.forEach((o) => {
    if (!o || !o.isCustomerUploaded) return;
    const uploaderUser = String(o.uploaderUsername || '').replace(/^@+/, '').trim();
    const uploaderId = String(o.uploaderCustomerId || '').trim().toUpperCase();
    const uploaderName = o.uploaderName || uploaderUser || 'Customer Uploader';
    const key = uploaderId || uploaderUser.toLowerCase() || uploaderName.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        uploaderCustomerId: uploaderId || 'N/A',
        uploaderUsername: uploaderUser,
        uploaderName,
        rentalCount: 0,
        bookTitles: [],
        grossAmount: 0,
        websiteShare: 0,
        uploaderPayout: 0
      });
    }
    const entry = map.get(key);
    entry.rentalCount += 1;
    entry.grossAmount += Number(o.totalAmount) || 0;
    entry.websiteShare += Number(o.websiteRevenue) || 0;
    entry.uploaderPayout += Number(o.uploaderPayout) || 0;
    if (o.bookTitle && !entry.bookTitles.includes(o.bookTitle)) {
      entry.bookTitles.push(o.bookTitle);
    }
  });
  return Array.from(map.values()).sort((a, b) => b.uploaderPayout - a.uploaderPayout);
}

function getPayoutBatchesMap() {
  if (isOrdersWiped()) return {};
  if (!window.DEV_COMMON || typeof window.DEV_COMMON.readJSON !== 'function') return {};
  return window.DEV_COMMON.readJSON(window.DEV_COMMON.PAYOUT_BATCHES_KEY, {});
}

function savePayoutBatchesMap(mapObj) {
  const clean = mapObj && typeof mapObj === 'object' ? mapObj : {};
  if (Object.keys(clean).length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  if (window.DEV_COMMON && typeof window.DEV_COMMON.writeJSON === 'function') {
    window.DEV_COMMON.writeJSON(window.DEV_COMMON.PAYOUT_BATCHES_KEY, clean);
  } else {
    try {
      localStorage.setItem('haraya_uploader_payout_batches_v1', JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof window.savePayoutBatches === 'function') {
    Promise.resolve(window.savePayoutBatches(clean)).catch(() => {});
  }
}

function persistOrdersStoreNonBlocking(ordersArray) {
  if (!Array.isArray(ordersArray)) return;
  if (ordersArray.length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  try {
    localStorage.setItem('haraya_orders_data', JSON.stringify(ordersArray));
    localStorage.setItem('haraya_orders', JSON.stringify(ordersArray));
  } catch (e) {}

  if (typeof saveOrders === 'function') {
    Promise.resolve(saveOrders(ordersArray)).catch(() => {});
  }

  const apiBase = window.HARAYA_API_BASE || '';
  fetch(`${apiBase}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ordersArray)
  }).catch(() => {});
}

window.saveOrderToBackend = function (orderPayload) {
  if (!orderPayload || typeof orderPayload !== 'object' || isDevOrder(orderPayload)) return null;
  try {
    localStorage.removeItem('haraya_wiped_non_catalog_at');
    localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
  } catch (e) {}

  let stored = [];
  try {
    stored = JSON.parse(
      localStorage.getItem('haraya_orders_data') || localStorage.getItem('haraya_orders') || '[]'
    );
    if (!Array.isArray(stored)) stored = [];
  } catch (e) {
    stored = [];
  }

  const ordId = String(orderPayload.orderId || `ORD-${Date.now()}`).trim();
  const bkId = normalizeOrderBookId(orderPayload.bookId);
  const key = `${ordId}_${bkId}`.toUpperCase();
  let updated = false;

  const next = stored.map((item) => {
    const itemKey = `${String(item.orderId || '').trim()}_${normalizeOrderBookId(item.bookId)}`.toUpperCase();
    if (itemKey === key) {
      updated = true;
      return Object.assign({}, item, orderPayload, { orderId: ordId, bookId: bkId });
    }
    return item;
  });

  if (!updated) {
    next.unshift(Object.assign({}, orderPayload, { orderId: ordId, bookId: bkId }));
  }

  persistOrdersStoreNonBlocking(next);
  return next;
};

window.setUploaderPayoutBatchStatus = function (uploaderKey, nextStatus) {
  const cleanKey = String(uploaderKey || '');
  if (!cleanKey) return;
  const map = getPayoutBatchesMap();
  const prev = map[cleanKey] || {};
  map[cleanKey] = {
    ...prev,
    status: ['Pending', 'Processing', 'Paid'].includes(nextStatus) ? nextStatus : 'Pending',
    paidDate:
      nextStatus === 'Paid'
        ? prev.paidDate || new Date().toISOString().slice(0, 10)
        : prev.paidDate || '',
    updatedAt: Date.now()
  };
  savePayoutBatchesMap(map);
  window.renderOrdersSection();
};

window.openUploaderPayoutNoteModal = function (uploaderKey) {
  if (typeof openDevModal !== 'function') return;
  const batches = getPayoutBatchesMap();
  const cur = batches[uploaderKey] || { status: 'Pending', paidDate: '', referenceNote: '' };
  openDevModal(`
    <div class="dev-modal-header">
      <div class="dev-modal-title">Uploader Payout Settlement Note</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
    </div>
    <form onsubmit="saveUploaderPayoutNote(event, '${escOrderAttr(uploaderKey)}')">
      <div class="dev-field">
        <label for="payout-batch-status">Settlement Status</label>
        <select id="payout-batch-status">
          <option value="Pending" ${cur.status === 'Pending' ? 'selected' : ''}>Pending</option>
          <option value="Processing" ${cur.status === 'Processing' ? 'selected' : ''}>Processing</option>
          <option value="Paid" ${cur.status === 'Paid' ? 'selected' : ''}>Paid</option>
        </select>
      </div>
      <div class="dev-field">
        <label for="payout-batch-date">Payout Date</label>
        <input type="date" id="payout-batch-date" value="${escOrderAttr(cur.paidDate || '')}">
      </div>
      <div class="dev-field">
        <label for="payout-batch-ref">Reference / Settlement Note</label>
        <input type="text" id="payout-batch-ref" value="${escOrderAttr(cur.referenceNote || '')}" placeholder="e.g., GCash / Bank Transfer Ref #2026-12">
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
        <button type="submit" class="dev-btn primary">Save Settlement</button>
      </div>
    </form>
  `);
};

window.saveUploaderPayoutNote = function (event, uploaderKey) {
  if (event) event.preventDefault();
  const statusVal = document.getElementById('payout-batch-status')?.value || 'Pending';
  const dateVal = (document.getElementById('payout-batch-date')?.value || '').trim();
  const refVal = (document.getElementById('payout-batch-ref')?.value || '').trim();
  const map = getPayoutBatchesMap();
  map[uploaderKey] = {
    status: statusVal,
    paidDate: dateVal,
    referenceNote: refVal,
    updatedAt: Date.now()
  };
  savePayoutBatchesMap(map);
  if (typeof closeDevModal === 'function') closeDevModal();
  window.renderOrdersSection();
};

window.getAllSystemOrders = function () {
  if (isOrdersWiped()) return [];

  const books = typeof getAllBackendBooks === 'function' ? getAllBackendBooks() : [];
  const customers =
    typeof getAllRegisteredCustomers === 'function' ? getAllRegisteredCustomers() : [];

  let submissions = [];
  try {
    if (typeof window.getAllBookSubmissions === 'function') {
      submissions = window.getAllBookSubmissions();
    } else if (typeof window.getBookSubmissions === 'function') {
      submissions = window.getBookSubmissions();
    } else {
      const rawSubs =
        localStorage.getItem('haraya_book_submissions_v1') ||
        localStorage.getItem('haraya_book_submissions') ||
        '[]';
      const parsed = JSON.parse(rawSubs);
      if (Array.isArray(parsed)) submissions = parsed;
    }
  } catch (e) {
    submissions = [];
  }

  const approvedSubmissions = submissions.filter(
    (s) => s && String(s.status || '').trim().toLowerCase() === 'approved'
  );

  const nowMs = Date.now();
  const todayISO =
    typeof window.formatLocalISODate === 'function'
      ? window.formatLocalISODate(new Date(nowMs))
      : new Date().toISOString().split('T')[0];
  const merged = new Map();

  function lookupBook(rawId, fallbackTitle, orderRecord = {}) {
    const targetNormId = normalizeOrderBookId(rawId);
    const targetRawUpper = String(rawId || '').trim().toUpperCase();

    const hit = books.find((b, idx) => {
      if (!b) return false;
      const bNorm = normalizeOrderBookId(b.bookId || b.id, idx);
      return (
        bNorm === targetNormId ||
        String(b.bookId || '').trim().toUpperCase() === targetRawUpper ||
        String(b.id || '').trim().toUpperCase() === targetRawUpper
      );
    });

    const cleanId = hit
      ? normalizeOrderBookId(hit.bookId || hit.id)
      : targetNormId || 'BK-001';
    const resolvedTitle = (hit && hit.title) || fallbackTitle || `Book (${rawId})`;
    const normTitle = String(resolvedTitle || '').trim().toLowerCase();

    // Only match APPROVED customer submissions to avoid falsely flagging developer books
    const matchedSub = approvedSubmissions.find((s) => {
      const subPubId = s.publishedBookId ? normalizeOrderBookId(s.publishedBookId) : '';
      const subId = String(s.submissionId || '').trim().toUpperCase();
      const hitSubId = String((hit && hit.submissionId) || '').trim().toUpperCase();
      const subTitle = String(s.title || '').trim().toLowerCase();
      if (subPubId && subPubId === cleanId) return true;
      if (hitSubId && subId && subId === hitSubId) return true;
      // Only fall back to title matching if the book does NOT explicitly belong to developer
      if (
        (!hit || String(hit.uploadedBy || '').toLowerCase() !== 'developer') &&
        normTitle &&
        subTitle &&
        subTitle === normTitle
      ) {
        return true;
      }
      return false;
    });

    const explicitBookSource = String((hit && hit.uploadedBy) || '').trim().toLowerCase();
    const explicitOrderSource = String(orderRecord.uploadedBy || '').trim().toLowerCase();

    const uploaderUser = String(
      (hit && (hit.submittedByUsername || hit.submittedBy)) ||
        (matchedSub && (matchedSub.submittedByUsername || matchedSub.submittedBy)) ||
        orderRecord.uploaderUsername ||
        ''
    )
      .replace(/^@+/, '')
      .trim();

    const uploaderCustomerId = String(
      (hit && hit.submittedByCustomerId) ||
        (matchedSub && matchedSub.submittedByCustomerId) ||
        orderRecord.uploaderCustomerId ||
        ''
    ).trim();

    const uploaderName = String(
      (hit && hit.submittedByName) ||
        (matchedSub && matchedSub.submittedByName) ||
        orderRecord.uploaderName ||
        uploaderUser ||
        ''
    ).trim();

    let isCustomerUploaded = false;
    if (explicitBookSource === 'developer') {
      isCustomerUploaded = false;
    } else if (
      explicitBookSource === 'customer' ||
      Boolean(hit && (hit.submissionId || hit.revenueShare || hit.submittedByUsername)) ||
      Boolean(matchedSub)
    ) {
      isCustomerUploaded = true;
    } else if (!hit) {
      // Preserve historical flag if book was later removed from catalog
      isCustomerUploaded = Boolean(
        orderRecord.isCustomerUploaded ||
          explicitOrderSource === 'customer' ||
          orderRecord.uploaderUsername ||
          orderRecord.uploaderCustomerId
      );
    }

    return {
      bookId: cleanId,
      title: resolvedTitle,
      uploadedBy: isCustomerUploaded ? 'customer' : 'developer',
      isCustomerUploaded,
      uploaderUsername: isCustomerUploaded ? uploaderUser : '',
      uploaderName: isCustomerUploaded ? uploaderName || 'Customer Uploader' : '',
      uploaderCustomerId: isCustomerUploaded ? uploaderCustomerId : ''
    };
  }

  function computeRevenueSplit(amount, bookInfo) {
    const gross = Number(amount) || 0;
    if (bookInfo && bookInfo.isCustomerUploaded) {
      // Customer-uploaded book: 10% to Developer (Total Revenue), 90% to Customer Uploader
      const webShare = Number((gross * 0.1).toFixed(2));
      const payout = Number((gross - webShare).toFixed(2));
      return { websiteRevenue: webShare, uploaderPayout: payout };
    }
    // Developer-uploaded book: 100% to Developer (Total Revenue)
    return { websiteRevenue: Number(gross.toFixed(2)), uploaderPayout: 0 };
  }

  function lookupCustomer(custId, fallbackName, fallbackUser) {
    const cleanUser = String(fallbackUser || '').replace(/^@/, '').trim().toLowerCase();
    const hit = customers.find(
      (c) =>
        String(c.customerId || c.userId || '').toUpperCase() === String(custId || '').toUpperCase() ||
        (cleanUser && c.username && String(c.username).replace(/^@/, '').trim().toLowerCase() === cleanUser)
    );
    if (hit) {
      return {
        customerId: hit.customerId || hit.userId || custId || 'CUST-001',
        customerName:
          `${hit.firstName || ''} ${hit.lastName || ''}`.trim() || hit.customerName || hit.username,
        username: String(hit.username || '').replace(/^@/, '')
      };
    }
    return {
      customerId: custId || 'CUST-001',
      customerName: fallbackName || fallbackUser || 'Customer',
      username: String(fallbackUser || '').replace(/^@/, '')
    };
  }

  function parseOrderDateMs(raw, endOfDayIfDateOnly) {
    if (!raw) return NaN;
    if (typeof raw === 'number') return raw;
    const str = String(raw).trim();
    const isoOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (isoOnly) {
      return new Date(
        parseInt(isoOnly[1], 10),
        parseInt(isoOnly[2], 10) - 1,
        parseInt(isoOnly[3], 10),
        endOfDayIfDateOnly ? 23 : 0,
        endOfDayIfDateOnly ? 59 : 0,
        endOfDayIfDateOnly ? 59 : 0,
        endOfDayIfDateOnly ? 999 : 0
      ).getTime();
    }
    return new Date(str).getTime();
  }

  function formatOrderDateTime(msOrRaw, endOfDayIfDateOnly) {
    const ms = parseOrderDateMs(msOrRaw, endOfDayIfDateOnly);
    if (isNaN(ms)) return String(msOrRaw || 'N/A');
    return new Date(ms).toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function formatOrderTiming(rec, rawStatus) {
    const { startAt, expiresAt } =
      typeof window.resolveOrderTimestamps === 'function'
        ? window.resolveOrderTimestamps(rec)
        : { startAt: rec.startAt, expiresAt: rec.expiresAt };
    const resolvedStartAt =
      typeof startAt === 'number' && !isNaN(startAt)
        ? startAt
        : parseOrderDateMs(rec.date || rec.startDateISO, false);
    const resolvedExpiresAt =
      typeof expiresAt === 'number' && !isNaN(expiresAt)
        ? expiresAt
        : parseOrderDateMs(rec.dueDate || rec.dueDateISO, true);
    const expiredByHelper =
      typeof window.isOrderExpired === 'function' ? window.isOrderExpired(rec, nowMs) : false;
    const expiredByDate = !isNaN(resolvedExpiresAt) && nowMs >= resolvedExpiresAt;
    let status = expiredByHelper || expiredByDate ? 'Expired' : 'Active';
    if (rawStatus && String(rawStatus).toLowerCase() === 'expired') {
      status = 'Expired';
    }
    const date = formatOrderDateTime(
      !isNaN(resolvedStartAt) ? resolvedStartAt : rec.date || rec.startDateISO || todayISO,
      false
    );
    const dueDate = formatOrderDateTime(
      !isNaN(resolvedExpiresAt) ? resolvedExpiresAt : rec.dueDate || rec.dueDateISO || todayISO,
      true
    );
    return {
      status,
      startAt: !isNaN(resolvedStartAt) ? resolvedStartAt : startAt,
      expiresAt: !isNaN(resolvedExpiresAt) ? resolvedExpiresAt : expiresAt,
      date,
      dueDate
    };
  }

  const globalOrders = typeof getOrders === 'function' ? getOrders() : [];
  let savedOrders = [];
  try {
    savedOrders = JSON.parse(
      localStorage.getItem('haraya_orders_data') || localStorage.getItem('haraya_orders') || '[]'
    );
    if (!Array.isArray(savedOrders)) savedOrders = [];
  } catch (e) {
    savedOrders = [];
  }

  const existingSavedKeys = new Set();
  savedOrders.forEach((o, idx) => {
    if (!o || !o.bookId) return;
    const ordId = String(o.orderId || `ORD-${idx + 1}`);
    existingSavedKeys.add(`${ordId}_${normalizeOrderBookId(o.bookId, idx)}`.toUpperCase());
  });

  [...globalOrders, ...savedOrders].forEach((o, idx) => {
    if (!o || !o.bookId || isDevOrder(o)) return;
    const bk = lookupBook(o.bookId, o.bookTitle || o.title, o);
    const cust = lookupCustomer(o.customerId, o.customerName, o.username);
    if (isDevOrder(cust)) return;
    const ordId = String(o.orderId || `ORD-${idx + 1}`);
    const key = `${ordId}_${bk.bookId}`.toUpperCase();
    const timing = formatOrderTiming(o, o.status);
    const totalAmount = Number(o.totalAmount ?? o.price) || 0;
    const split = computeRevenueSplit(totalAmount, bk);
    merged.set(key, {
      orderId: ordId,
      customerId: cust.customerId,
      customerName: cust.customerName,
      username: cust.username,
      bookId: bk.bookId,
      bookTitle: bk.title,
      uploadedBy: bk.uploadedBy,
      isCustomerUploaded: bk.isCustomerUploaded,
      uploaderUsername: bk.uploaderUsername,
      uploaderName: bk.uploaderName,
      uploaderCustomerId: bk.uploaderCustomerId,
      duration: o.duration || '7 Days',
      date: timing.date,
      dueDate: timing.dueDate,
      rawDate: o.rawDate || o.date || todayISO,
      rawDueDate: o.rawDueDate || o.dueDate || todayISO,
      startAt: timing.startAt,
      expiresAt: timing.expiresAt,
      totalAmount,
      websiteRevenue: split.websiteRevenue,
      uploaderPayout: split.uploaderPayout,
      status: timing.status
    });
  });

  let foundNewOrderToPersist = false;

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const storageKey = localStorage.key(i);
      if (!storageKey || !storageKey.startsWith('haraya_tx_history_')) continue;
      const fallbackUser = storageKey.replace('haraya_tx_history_', '');
      if (isDevOrder({ username: fallbackUser })) continue;
      const txItems = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(txItems)) continue;
      txItems.forEach((tx) => {
        if (!tx || !tx.orderId || isDevOrder(tx)) return;
        const bk = lookupBook(tx.bookId, tx.title || tx.bookTitle, tx);
        const cust = lookupCustomer(tx.customerId, tx.customerName, tx.username || fallbackUser);
        if (isDevOrder(cust)) return;
        const key = `${tx.orderId}_${bk.bookId}`.toUpperCase();
        const timing = formatOrderTiming(tx, null);
        const totalAmount = Number(tx.price ?? tx.totalAmount) || 0;
        const split = computeRevenueSplit(totalAmount, bk);
        if (!merged.has(key)) {
          if (!existingSavedKeys.has(key)) foundNewOrderToPersist = true;
          merged.set(key, {
            orderId: tx.orderId,
            customerId: cust.customerId,
            customerName: cust.customerName,
            username: cust.username,
            bookId: bk.bookId,
            bookTitle: tx.title || bk.title,
            uploadedBy: bk.uploadedBy,
            isCustomerUploaded: bk.isCustomerUploaded,
            uploaderUsername: bk.uploaderUsername,
            uploaderName: bk.uploaderName,
            uploaderCustomerId: bk.uploaderCustomerId,
            duration: tx.duration || '7 Days',
            date: timing.date,
            dueDate: timing.dueDate,
            rawDate: tx.startDateISO || todayISO,
            rawDueDate: tx.dueDateISO || todayISO,
            startAt: timing.startAt,
            expiresAt: timing.expiresAt,
            totalAmount,
            websiteRevenue: split.websiteRevenue,
            uploaderPayout: split.uploaderPayout,
            status: timing.status
          });
        } else {
          const existing = merged.get(key);
          if (!existing.expiresAt && timing.expiresAt) {
            existing.startAt = timing.startAt;
            existing.expiresAt = timing.expiresAt;
            existing.date = timing.date;
            existing.dueDate = timing.dueDate;
            existing.status = timing.status;
          }
        }
      });
    }
  } catch (e) {}

  const sortedOrders = Array.from(merged.values()).sort((a, b) => {
    const diff = orderStartMs(b) - orderStartMs(a);
    if (diff !== 0) return diff;
    return String(b.orderId || '').localeCompare(String(a.orderId || ''), undefined, {
      numeric: true
    });
  });

  if (foundNewOrderToPersist && sortedOrders.length > 0) {
    persistOrdersStoreNonBlocking(sortedOrders);
  }

  return sortedOrders;
};

window.switchOrderSubPortal = function (portalName) {
  ORDER_STATE.activeSubPortal = portalName === 'PAYOUTS' ? 'PAYOUTS' : 'ORDERS';
  window.renderOrdersSection();
};

window.renderOrdersSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view) return;
  const allOrders = window.getAllSystemOrders();
  const isPayoutsPortal = ORDER_STATE.activeSubPortal === 'PAYOUTS';

  const portalTabsHTML = `
    <div class="order-portal-tabs">
      <button type="button" class="order-portal-tab-btn ${!isPayoutsPortal ? 'active' : ''}"
        onclick="switchOrderSubPortal('ORDERS')">
        Rental Orders
      </button>
      <button type="button" class="order-portal-tab-btn ${isPayoutsPortal ? 'active' : ''}"
        onclick="switchOrderSubPortal('PAYOUTS')">
        Uploader Payouts (90%)
      </button>
    </div>
  `;

  if (isPayoutsPortal) {
    const allPayouts = buildUploaderPayoutRecords(allOrders);
    const batchesMap = getPayoutBatchesMap();
    const pq = ORDER_STATE.payoutSearch.trim().toLowerCase();
    const filteredPayouts = allPayouts.filter((u) => {
      if (!pq) return true;
      return (
        String(u.uploaderName || '').toLowerCase().includes(pq) ||
        String(u.uploaderUsername || '').toLowerCase().includes(pq) ||
        String(u.uploaderCustomerId || '').toLowerCase().includes(pq) ||
        u.bookTitles.some((t) => String(t).toLowerCase().includes(pq))
      );
    });
    const totalGross = filteredPayouts.reduce((s, u) => s + u.grossAmount, 0);
    const totalWebShare = filteredPayouts.reduce((s, u) => s + u.websiteShare, 0);
    const totalPayoutDue = filteredPayouts.reduce((s, u) => s + u.uploaderPayout, 0);

    view.innerHTML = `
      <div class="dev-panel">
        ${portalTabsHTML}
        <div class="dev-search-box">
          <input type="text" id="dev-payout-search" class="dev-search-input"
            placeholder="Search by Uploader Name, Username, Customer ID, or Book Title..."
            value="${escOrderAttr(ORDER_STATE.payoutSearch)}">
          <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
        </div>
        <div class="dev-toolbar">
          <div class="dev-panel-title" style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span>Customer Uploader Payout Record</span>
            <span class="buyer-rule-pill">90% Uploader Share • 10% Developer Revenue • Monthly Payout</span>
          </div>
          <div class="dev-toolbar-actions">
            <div class="revenue-summary-pills">
              <span class="rev-pill">Gross Rentals: <strong>₱${totalGross.toFixed(2)}</strong></span>
              <span class="rev-pill web-rev">Developer Share (10%): <strong>₱${totalWebShare.toFixed(2)}</strong></span>
              <span class="rev-pill payout-rev">Uploader Payouts (90%): <strong>₱${totalPayoutDue.toFixed(2)}</strong></span>
            </div>
          </div>
        </div>
        <div class="dev-table-wrap">
          <table class="dev-table">
            <thead>
              <tr>
                <th>Uploader</th>
                <th>Uploaded Titles Rented</th>
                <th>Rentals</th>
                <th>Gross Rental</th>
                <th>Developer Share (10%)</th>
                <th>Uploader Payout (90%)</th>
                <th>Settlement</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredPayouts.length === 0
                  ? `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--text-muted);">No customer-uploaded book payouts recorded yet.</td></tr>`
                  : filteredPayouts
                      .map((u) => {
                        const batch = batchesMap[u.key] || {
                          status: 'Pending',
                          paidDate: '',
                          referenceNote: ''
                        };
                        const safeUKey = escOrderAttr(u.key);
                        return `
                          <tr>
                            <td>
                              <div style="font-weight:700;">${escOrderHTML(u.uploaderName)}</div>
                              <div style="font-family:monospace; font-size:0.75rem; color:var(--text-muted);">
                                ID: ${escOrderHTML(u.uploaderCustomerId)}${u.uploaderUsername ? ` (@${escOrderHTML(u.uploaderUsername)})` : ''}
                              </div>
                            </td>
                            <td>
                              <div class="buyer-book-tags">
                                ${u.bookTitles.map((t) => `<span class="buyer-book-tag">${escOrderHTML(t)}</span>`).join('')}
                              </div>
                            </td>
                            <td style="white-space:nowrap;">${u.rentalCount}</td>
                            <td><span class="price-text-cream">₱${u.grossAmount.toFixed(2)}</span></td>
                            <td><span style="color:#7ee276; font-weight:700;">₱${u.websiteShare.toFixed(2)}</span></td>
                            <td><span style="color:#f3b169; font-weight:700;">₱${u.uploaderPayout.toFixed(2)}</span></td>
                            <td style="white-space:nowrap;">
                              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <select class="dev-select" style="padding:4px 8px; font-size:0.74rem;"
                                  onchange="setUploaderPayoutBatchStatus('${safeUKey}', this.value)">
                                  <option value="Pending" ${batch.status === 'Pending' ? 'selected' : ''}>Pending</option>
                                  <option value="Processing" ${batch.status === 'Processing' ? 'selected' : ''}>Processing</option>
                                  <option value="Paid" ${batch.status === 'Paid' ? 'selected' : ''}>Paid</option>
                                </select>
                                <button type="button" class="tbl-btn" onclick="openUploaderPayoutNoteModal('${safeUKey}')">Note</button>
                              </div>
                              ${
                                batch.paidDate || batch.referenceNote
                                  ? `<div class="order-split-sub">${escOrderHTML(batch.paidDate || '')}${batch.paidDate && batch.referenceNote ? ' • ' : ''}${escOrderHTML(batch.referenceNote || '')}</div>`
                                  : ''
                              }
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

    const payoutInp = document.getElementById('dev-payout-search');
    if (payoutInp) {
      payoutInp.addEventListener('input', (e) => {
        ORDER_STATE.payoutSearch = e.target.value;
        window.renderOrdersSection();
        const el = document.getElementById('dev-payout-search');
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }
    return;
  }

  if (ORDER_STATE.countBasis === 'UNIQUE' && ORDER_STATE.statusLevel === 'OFF') {
    ORDER_STATE.statusLevel = 'ALL';
  }
  const query = ORDER_STATE.search.trim().toLowerCase();
  const statusScoped = allOrders.filter((o) => {
    if (ORDER_STATE.statusLevel === 'OFF' || ORDER_STATE.statusLevel === 'ALL') {
      return true;
    }
    return String(o.status || '').toUpperCase() === ORDER_STATE.statusLevel;
  });
  const parsedCount = parseInt(String(ORDER_STATE.countValue).trim(), 10);
  const countFilterActive =
    String(ORDER_STATE.countValue).trim() !== '' && !isNaN(parsedCount) && parsedCount >= 1;
  let matchedBuyers = [];
  let matchedBuyerKeys = null;
  if (countFilterActive) {
    matchedBuyers = findMatchingBuyers(
      statusScoped,
      parsedCount,
      ORDER_STATE.countMode,
      ORDER_STATE.countBasis
    );
    matchedBuyerKeys = new Set(matchedBuyers.map((b) => b.key));
    if (ORDER_STATE.selectedBuyerKey && !matchedBuyerKeys.has(ORDER_STATE.selectedBuyerKey)) {
      ORDER_STATE.selectedBuyerKey = '';
    }
  } else {
    ORDER_STATE.selectedBuyerKey = '';
  }
  const activeBuyer = matchedBuyers.find((b) => b.key === ORDER_STATE.selectedBuyerKey) || null;
  const basisScoped =
    ORDER_STATE.countBasis === 'UNIQUE' ? pickUniqueOrders(statusScoped) : statusScoped;
  const visibleOrders = basisScoped.filter((o) => {
    const bKey = buyerKeyOf(o);
    if (countFilterActive) {
      if (!matchedBuyerKeys.has(bKey)) return false;
      if (ORDER_STATE.selectedBuyerKey && bKey !== ORDER_STATE.selectedBuyerKey) {
        return false;
      }
    }
    if (!query) return true;
    return (
      String(o.orderId || '').toLowerCase().includes(query) ||
      String(o.customerId || '').toLowerCase().includes(query) ||
      String(o.customerName || '').toLowerCase().includes(query) ||
      String(o.username || '').toLowerCase().includes(query) ||
      String(o.bookId || '').toLowerCase().includes(query) ||
      String(o.bookTitle || '').toLowerCase().includes(query)
    );
  });

  const websiteTotalRevenue = visibleOrders.reduce(
    (sum, o) => sum + (Number(o.websiteRevenue) || 0),
    0
  );
  const anyFilterActive = Boolean(
    query ||
      ORDER_STATE.statusLevel !== 'OFF' ||
      ORDER_STATE.countBasis !== 'TOTAL' ||
      ORDER_STATE.countMode !== 'EXACT' ||
      countFilterActive ||
      ORDER_STATE.selectedBuyerKey
  );
  const modeText =
    ORDER_STATE.countMode === 'MIN'
      ? 'At least'
      : ORDER_STATE.countMode === 'MAX'
      ? 'At most'
      : 'Exactly';
  const basisText =
    ORDER_STATE.countBasis === 'UNIQUE' ? 'Unique Rental (Active > Expired)' : 'Total Rental';
  const levelText =
    ORDER_STATE.statusLevel === 'OFF'
      ? 'No Status Filter'
      : ORDER_STATE.statusLevel === 'ACTIVE'
      ? 'Active Only'
      : ORDER_STATE.statusLevel === 'EXPIRED'
      ? 'Expired Only'
      : 'All (Active & Expired)';

  view.innerHTML = `
    <div class="dev-panel">
      ${portalTabsHTML}
      <div class="dev-search-box">
        <input type="text" id="dev-order-search" class="dev-search-input"
          placeholder="Search by Order ID, Customer ID, Customer Name, Username, or Book..."
          value="${escOrderAttr(ORDER_STATE.search)}">
        <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
      </div>
      <div class="order-filter-strip">
        <div class="order-filter-fields">
          <div class="order-filter-group">
            <label for="dev-order-count-mode">Condition</label>
            <select id="dev-order-count-mode" class="dev-select" onchange="setBackendOrderCountMode(this.value)">
              <option value="EXACT" ${ORDER_STATE.countMode === 'EXACT' ? 'selected' : ''}>Exactly (=)</option>
              <option value="MIN" ${ORDER_STATE.countMode === 'MIN' ? 'selected' : ''}>At least (≥)</option>
              <option value="MAX" ${ORDER_STATE.countMode === 'MAX' ? 'selected' : ''}>At most (≤)</option>
            </select>
          </div>
          <div class="order-filter-group">
            <label for="dev-order-book-count">Books</label>
            <input type="number" id="dev-order-book-count" class="order-count-input"
              min="1" step="1" placeholder="Any #"
              value="${escOrderAttr(ORDER_STATE.countValue)}">
          </div>
          <div class="order-filter-group">
            <label for="dev-order-count-basis">Count Type</label>
            <select id="dev-order-count-basis" class="dev-select" onchange="setBackendOrderCountBasis(this.value)">
              <option value="TOTAL" ${ORDER_STATE.countBasis === 'TOTAL' ? 'selected' : ''}>Total Rental (All Orders)</option>
              <option value="UNIQUE" ${ORDER_STATE.countBasis === 'UNIQUE' ? 'selected' : ''}>Unique Rental (1 per Book)</option>
            </select>
          </div>
          <div class="order-filter-group">
            <label for="dev-order-level">Level</label>
            <select id="dev-order-level" class="dev-select" onchange="setBackendOrderStatusFilter(this.value)">
              <option value="OFF" ${ORDER_STATE.statusLevel === 'OFF' ? 'selected' : ''} ${ORDER_STATE.countBasis === 'UNIQUE' ? 'disabled' : ''}>No Status Filter</option>
              <option value="ALL" ${ORDER_STATE.statusLevel === 'ALL' ? 'selected' : ''}>All (Active & Expired)</option>
              <option value="ACTIVE" ${ORDER_STATE.statusLevel === 'ACTIVE' ? 'selected' : ''}>Active (Active Only)</option>
              <option value="EXPIRED" ${ORDER_STATE.statusLevel === 'EXPIRED' ? 'selected' : ''}>Expired (Expired Only)</option>
            </select>
          </div>
        </div>
        ${
          anyFilterActive
            ? `<button type="button" class="dev-btn" onclick="resetBackendOrderFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
            : ''
        }
      </div>
      ${
        countFilterActive
          ? `
            <div class="buyer-summary-section">
              <div class="buyer-summary-bar">
                <div class="buyer-summary-title">
                  <span>Matching Buyers</span>
                  <span class="buyer-rule-pill">${modeText} ${parsedCount} • ${basisText} • ${levelText}</span>
                </div>
              </div>
              ${
                matchedBuyers.length === 0
                  ? `<div style="font-size:0.84rem; color:var(--text-muted); padding:10px 0;">No customers matched this filter.</div>`
                  : `<div class="dev-table-wrap">
                      <table class="dev-table">
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Count</th>
                            <th>Rented Titles</th>
                            <th>${ORDER_STATE.countBasis === 'UNIQUE' ? 'Unique Total' : 'Total Spent'}</th>
                            <th style="text-align:right;">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${matchedBuyers
                            .map((b) => {
                              const selected = ORDER_STATE.selectedBuyerKey === b.key;
                              const safeKey = b.key.replace(/'/g, "\\'");
                              const mainCount =
                                ORDER_STATE.countBasis === 'UNIQUE'
                                  ? `${b.uniqueCount} Unique`
                                  : `${b.totalRentals} Total`;
                              const subCount =
                                ORDER_STATE.countBasis === 'UNIQUE'
                                  ? `${b.totalRentals} total order${b.totalRentals === 1 ? '' : 's'}`
                                  : `${b.uniqueCount} unique title${b.uniqueCount === 1 ? '' : 's'}`;
                              return `
                                <tr>
                                  <td>
                                    <div style="font-weight:700;">${escOrderHTML(b.customerName)}</div>
                                    <div style="font-family:monospace; font-size:0.75rem; color:var(--text-muted);">
                                      ${escOrderHTML(b.customerId)}
                                    </div>
                                  </td>
                                  <td style="white-space:nowrap;">
                                    <span class="status-badge ${selected ? 'ok' : 'neutral'}">${mainCount}</span>
                                    <div style="font-size:0.72rem; color:var(--text-muted); margin-top:3px;">${subCount}</div>
                                  </td>
                                  <td>
                                    <div class="buyer-book-tags">
                                      ${b.titles.map((t) => `<span class="buyer-book-tag">${escOrderHTML(t)}</span>`).join('')}
                                    </div>
                                  </td>
                                  <td><span class="price-text-cream">₱${b.spentDisplay.toFixed(2)}</span></td>
                                  <td style="text-align:right; white-space:nowrap;">
                                    <button type="button" class="tbl-btn ${selected ? 'active-filter' : ''}" onclick="toggleSelectedOrderBuyer('${safeKey}')">
                                      ${selected ? 'Showing ✓' : 'Filter Orders'}
                                    </button>
                                  </td>
                                </tr>
                              `;
                            })
                            .join('')}
                        </tbody>
                      </table>
                    </div>`
              }
            </div>
          `
          : ''
      }
      <div class="dev-toolbar">
        <div class="dev-panel-title" style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span>Rental Orders Database</span>
          ${
            ORDER_STATE.countBasis === 'UNIQUE'
              ? `<span class="buyer-rule-pill">Unique Only (Active Preferred, Newest per Book)</span>`
              : ''
          }
          ${
            activeBuyer
              ? `<span class="buyer-active-filter-chip" onclick="toggleSelectedOrderBuyer('${activeBuyer.key.replace(/'/g, "\\'")}')" title="Clear customer filter">
                  ${escOrderHTML(activeBuyer.customerName)} ×
                </span>`
              : ''
          }
        </div>
        <div class="dev-toolbar-actions">
          <div class="revenue-summary-pills">
            <span class="rev-pill web-rev" title="100% of developer-uploaded books + 10% of customer-uploaded books">
              Total Revenue: <strong>₱${websiteTotalRevenue.toFixed(2)}</strong>
            </span>
          </div>
        </div>
      </div>
      <div class="dev-table-wrap">
        <table class="dev-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer ID & Name</th>
              <th>Book ID & Title</th>
              <th>Duration</th>
              <th>Start Date & Time</th>
              <th>Due Date & Time</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              visibleOrders.length === 0
                ? `<tr><td colspan="8" style="text-align:center; padding:30px; color:var(--text-muted);">No matching rental orders found.</td></tr>`
                : visibleOrders
                    .map((o) => {
                      const stUpper = String(o.status || 'Active').toUpperCase();
                      const badgeClass =
                        stUpper === 'ACTIVE' ? 'ok' : stUpper === 'EXPIRED' ? 'err' : 'neutral';
                      return `
                        <tr>
                          <td><span class="id-code-pill">${escOrderHTML(o.orderId)}</span></td>
                          <td>
                            <div style="font-weight:700;">${escOrderHTML(o.customerName)}</div>
                            <div style="font-family:monospace; font-size:0.75rem; color:var(--text-muted);">ID: ${escOrderHTML(o.customerId)}</div>
                          </td>
                          <td>
                            <div style="font-weight:700;">${escOrderHTML(o.bookTitle)}</div>
                            <div style="font-family:monospace; font-size:0.75rem; color:var(--text-muted);">${escOrderHTML(o.bookId)}</div>
                          </td>
                          <td style="white-space:nowrap;">${escOrderHTML(o.duration)}</td>
                          <td style="white-space:nowrap;">${escOrderHTML(o.date)}</td>
                          <td style="white-space:nowrap;">${escOrderHTML(o.dueDate)}</td>
                          <td>
                            <span class="price-text-cream">₱${Number(o.totalAmount).toFixed(2)}</span>
                            ${
                              o.isCustomerUploaded
                                ? `<div class="order-split-sub">Dev (10%): ₱${Number(o.websiteRevenue).toFixed(2)}<br>Payout (90%): ₱${Number(o.uploaderPayout).toFixed(2)}</div>`
                                : ''
                            }
                          </td>
                          <td><span class="status-badge ${badgeClass}">${stUpper}</span></td>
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

  const searchInput = document.getElementById('dev-order-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      ORDER_STATE.search = e.target.value;
      window.renderOrdersSection();
      const el = document.getElementById('dev-order-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }
  const countInput = document.getElementById('dev-order-book-count');
  if (countInput) {
    countInput.addEventListener('input', (e) => {
      ORDER_STATE.countValue = e.target.value;
      ORDER_STATE.selectedBuyerKey = '';
      window.renderOrdersSection();
      const el = document.getElementById('dev-order-book-count');
      if (el) {
        el.focus();
      }
    });
  }
};

window.setBackendOrderStatusFilter = function (st) {
  if (ORDER_STATE.countBasis === 'UNIQUE' && st === 'OFF') {
    ORDER_STATE.statusLevel = 'ALL';
  } else {
    ORDER_STATE.statusLevel = st || 'OFF';
  }
  ORDER_STATE.selectedBuyerKey = '';
  window.renderOrdersSection();
};

window.setBackendOrderCountMode = function (mode) {
  ORDER_STATE.countMode = mode || 'EXACT';
  ORDER_STATE.selectedBuyerKey = '';
  window.renderOrdersSection();
};

window.setBackendOrderCountBasis = function (basis) {
  ORDER_STATE.countBasis = basis || 'TOTAL';
  if (ORDER_STATE.countBasis === 'UNIQUE' && ORDER_STATE.statusLevel === 'OFF') {
    ORDER_STATE.statusLevel = 'ALL';
  }
  ORDER_STATE.selectedBuyerKey = '';
  window.renderOrdersSection();
};

window.toggleSelectedOrderBuyer = function (buyerKey) {
  ORDER_STATE.selectedBuyerKey = ORDER_STATE.selectedBuyerKey === buyerKey ? '' : buyerKey;
  window.renderOrdersSection();
};

window.resetBackendOrderFilters = function () {
  ORDER_STATE.search = '';
  ORDER_STATE.statusLevel = 'OFF';
  ORDER_STATE.countValue = '';
  ORDER_STATE.countMode = 'EXACT';
  ORDER_STATE.countBasis = 'TOTAL';
  ORDER_STATE.selectedBuyerKey = '';
  window.renderOrdersSection();
};
