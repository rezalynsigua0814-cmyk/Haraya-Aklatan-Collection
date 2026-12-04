// frontend/transactions.js
// Permanent, read-only Transaction History Portal (Users cannot delete any transaction)

function getPermanentTxKey() {
  const user = (sessionStorage.getItem('loggedInUser') || 'guest').trim().toLowerCase();
  return `haraya_tx_history_${user}`;
}

// Appends a newly confirmed order into the user's immutable transaction ledger
window.recordPermanentTransaction = function (receiptData) {
  if (!receiptData || !Array.isArray(receiptData.items)) return;
  const key = getPermanentTxKey();
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(history)) history = [];
  } catch (e) {
    history = [];
  }

  receiptData.items.forEach((item, idx) => {
    const itemOrderId = item.orderId || (idx === 0 ? receiptData.orderId : `${receiptData.orderId}-${idx + 1}`);
    const exists = history.some(tx => String(tx.orderId) === String(itemOrderId) && String(tx.bookId) === String(item.bookId));
    if (!exists) {
      history.unshift({
        orderId: itemOrderId,
        batchOrderId: receiptData.orderId,
        timestamp: receiptData.timestamp || new Date().toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }),
        createdAt: item.startAt || Date.now(),
        customerId: receiptData.customerId,
        customerName: receiptData.fullName,
        username: receiptData.username,
        bookId: item.bookId,
        title: item.title,
        author: item.author,
        genre: item.genre,
        cover: item.cover,
        duration: item.duration,
        days: item.days || parseInt(item.duration, 10) || 7,
        price: Number(item.price) || 0,
        startDateISO: item.startDateISO,
        dueDateISO: item.dueDateISO,
        startAt: item.startAt,
        expiresAt: item.expiresAt,
        startReadable: item.startReadable,
        dueReadable: item.dueReadable
      });
    }
  });

  try {
    localStorage.setItem(key, JSON.stringify(history));
  } catch (e) {}
};

// Merges permanent ledger + global orders so no transaction is ever lost
window.getUserImmutableTransactions = function () {
  const cust = typeof getCheckoutCustomerInfo === 'function'
    ? getCheckoutCustomerInfo()
    : { customerId: 'CUST-100001', fullName: 'Customer', username: sessionStorage.getItem('loggedInUser') || '' };
  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const key = getPermanentTxKey();
  let ledger = [];

  try {
    ledger = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(ledger)) ledger = [];
  } catch (e) {
    ledger = [];
  }

  const seenKeys = new Set(ledger.map(tx => `${tx.orderId}_${tx.bookId}`.toUpperCase()));

  // Backfill from global system orders if any exist for this customer
  const globalOrders = typeof getOrders === 'function' ? getOrders() : [];
  globalOrders.forEach(o => {
    if (String(o.customerId || '').toUpperCase() !== String(cust.customerId).toUpperCase()) return;
    const book = catalog.find(b =>
      typeof window.booksMatchId === 'function'
        ? window.booksMatchId(b, o.bookId)
        : String(b.bookId || b.id) === String(o.bookId)
    );
    const cleanBkId = book && typeof getCleanBookId === 'function'
      ? getCleanBookId(book)
      : String(o.bookId || 'BK-001').toUpperCase();
    const compositeKey = `${o.orderId}_${cleanBkId}`.toUpperCase();

    if (!seenKeys.has(compositeKey)) {
      seenKeys.add(compositeKey);
      const startReadable = o.startReadable || (o.startAt && typeof formatLocalDateTime === 'function' ? formatLocalDateTime(o.startAt) : (o.date || '-'));
      const dueReadable = o.dueReadable || (o.expiresAt && typeof formatLocalDateTime === 'function' ? formatLocalDateTime(o.expiresAt) : (o.dueDate || '-'));

      ledger.push({
        orderId: o.orderId,
        batchOrderId: o.orderId,
        timestamp: o.startAt && typeof formatLocalDateTime === 'function' ? formatLocalDateTime(o.startAt) : (o.date || 'Recorded Order'),
        createdAt: o.startAt || (o.date ? new Date(o.date).getTime() : 0),
        customerId: cust.customerId,
        customerName: cust.fullName,
        username: cust.username,
        bookId: cleanBkId,
        title: book ? book.title : `Book (${cleanBkId})`,
        author: book ? book.author : 'Unknown Author',
        genre: book ? (book.genre || book.category || 'General') : 'General',
        cover: book && book.cover ? book.cover : DEFAULT_COVER,
        duration: o.duration || '7 Days',
        price: Number(o.totalAmount) || 0,
        startDateISO: o.date || '',
        dueDateISO: o.dueDate || '',
        startAt: o.startAt || null,
        expiresAt: o.expiresAt || null,
        startReadable: startReadable,
        dueReadable: dueReadable
      });
    }
  });

  // Save synced ledger back to localStorage so it remains permanent
  try {
    localStorage.setItem(key, JSON.stringify(ledger));
  } catch (e) {}

  return ledger.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

window.renderTransactionsPortal = function () {
  const container = document.getElementById('dynamic-content');
  if (!container) return;
  const transactions = getUserImmutableTransactions();
  const totalSpent = transactions.reduce((sum, tx) => sum + (Number(tx.price) || 0), 0);

  container.innerHTML = `
    <div class="section-header-row" style="margin-top: 10px;">
      <div class="section-title-group">
        <div class="section-heading">📜 Transaction History Portal</div>
        <div class="section-subtitle">Permanent, non-deletable record of all your book rental transactions (${transactions.length} total)</div>
      </div>
      <div class="section-controls">
        <div style="background: rgba(25, 20, 16, 0.95); border: 1px solid var(--border-brown); padding: 6px 14px; border-radius: 6px; font-size: 0.82rem;">
          Total Lifetime Spend: <strong style="color: var(--accent-primary);">₱${totalSpent.toFixed(2)}</strong>
        </div>
      </div>
    </div>

    ${transactions.length === 0
      ? `<div class="portal-box" style="text-align: center; padding: 40px 20px; margin-top: 16px;">
          <p style="color: #bfa181; font-size: 0.95rem;">You have no rental transactions yet. Rent a book from the Book Collection to see your official records here.</p>
        </div>`
      : `
        <div class="tx-history-list">
          ${transactions.map((tx, idx) => {
            const { startAt, expiresAt } = typeof window.resolveOrderTimestamps === 'function'
              ? window.resolveOrderTimestamps(tx)
              : { startAt: tx.startAt, expiresAt: tx.expiresAt };
            const displayStart = startAt && typeof formatLocalDateTime === 'function'
              ? formatLocalDateTime(startAt)
              : tx.startReadable;
            const displayDue = expiresAt && typeof formatLocalDateTime === 'function'
              ? formatLocalDateTime(expiresAt)
              : tx.dueReadable;

            return `
              <div class="tx-card">
                <div class="tx-card-header">
                  <div class="tx-order-meta">
                    <span class="tx-order-badge">Order ID ${tx.orderId}</span>
                    <span class="tx-date-text">${tx.timestamp}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <button type="button" class="receipt-back-btn" onclick="openTransactionReceiptModal(${idx})">
                      View E-Receipt
                    </button>
                  </div>
                </div>
                <div class="tx-card-body">
                  <img src="${tx.cover || DEFAULT_COVER}" alt="${tx.title}" class="tx-book-thumb" onerror="this.src='${DEFAULT_COVER}'">
                  <div class="tx-book-details">
                    <div class="tx-book-title">
                      ${tx.title} <span style="font-family:monospace; font-size:0.8rem; color:var(--text-muted);">(${tx.bookId})</span>
                    </div>
                    <div class="tx-book-sub">by ${tx.author} • ${tx.genre}</div>
                    <div class="tx-schedule-row">
                      <span>Duration: <strong>${tx.duration}</strong></span>
                      <span>•</span>
                      <span>Start: <strong>${displayStart}</strong></span>
                      <span>•</span>
                      <span>Due: <strong>${displayDue}</strong></span>
                    </div>
                  </div>
                  <div class="tx-price-col">
                    <span class="tx-price-label">Amount Paid</span>
                    <strong class="tx-price-val">₱${Number(tx.price).toFixed(2)}</strong>
                    <span class="tx-immutable-tag">🔒 Permanent Record</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `
    }

    <div id="tx-receipt-modal" class="tx-modal-overlay" onclick="closeTransactionReceiptModal(event)">
      <div class="tx-modal-box" onclick="event.stopPropagation()">
        <div id="tx-receipt-modal-body"></div>
      </div>
    </div>
  `;
};

window.openTransactionReceiptModal = function (txIndex) {
  const transactions = getUserImmutableTransactions();
  const tx = transactions[txIndex];
  if (!tx) return;
  const modal = document.getElementById('tx-receipt-modal');
  const body = document.getElementById('tx-receipt-modal-body');
  if (!modal || !body) return;

  const { startAt, expiresAt } = typeof window.resolveOrderTimestamps === 'function'
    ? window.resolveOrderTimestamps(tx)
    : { startAt: tx.startAt, expiresAt: tx.expiresAt };
  const displayStart = startAt && typeof formatLocalDateTime === 'function'
    ? formatLocalDateTime(startAt)
    : tx.startReadable;
  const displayDue = expiresAt && typeof formatLocalDateTime === 'function'
    ? formatLocalDateTime(expiresAt)
    : tx.dueReadable;

  body.innerHTML = `
    <div class="final-receipt-ticket">
      <div class="receipt-stamp-header">
        <div class="receipt-check-badge">✓</div>
        <div class="receipt-brand-name">HARAYA AKLATAN COLLECTION</div>
        <div class="receipt-official-label">OFFICIAL ARCHIVED E-RECEIPT</div>
        <div class="receipt-order-no">Order ID ${tx.orderId}</div>
        <div class="receipt-timestamp">${tx.timestamp}</div>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-meta-section">
        <div class="receipt-line">
          <span>Customer ID</span>
          <strong style="font-family: monospace;">${tx.customerId}</strong>
        </div>
        <div class="receipt-line">
          <span>Customer Name</span>
          <strong>${tx.customerName}</strong>
        </div>
        <div class="receipt-line">
          <span>Username</span>
          <strong style="font-family: monospace;">${tx.username}</strong>
        </div>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-item-block">
        <div class="checkout-item-card" style="margin-bottom: 10px;">
          <img src="${tx.cover || DEFAULT_COVER}" alt="${tx.title}" class="checkout-item-thumb" onerror="this.src='${DEFAULT_COVER}'">
          <div class="checkout-item-info">
            <div class="checkout-item-title">
              ${tx.title} <span style="font-size:0.78rem; color:var(--text-muted); font-family:monospace;">(${tx.bookId})</span>
            </div>
            <div class="checkout-item-sub">${tx.author} • ${tx.genre}</div>
            <div class="checkout-item-price-row">
              <span class="checkout-item-price">₱${Number(tx.price).toFixed(2)}</span>
              <span class="checkout-item-qty">1x (${tx.duration})</span>
            </div>
          </div>
        </div>
        <div class="receipt-line">
          <span>Start Date & Time (${tx.bookId})</span>
          <strong>${displayStart}</strong>
        </div>
        <div class="receipt-line">
          <span>Expiration / Due Date (${tx.bookId})</span>
          <strong>${displayDue}</strong>
        </div>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-total-block">
        <div class="receipt-line">
          <span>Subtotal (1 Item)</span>
          <span>₱${Number(tx.price).toFixed(2)}</span>
        </div>
        <div class="receipt-line grand-total">
          <span>TOTAL PAID</span>
          <span>₱${Number(tx.price).toFixed(2)}</span>
        </div>
      </div>
      <div class="receipt-footer-note">
        This is a permanent, non-deletable transaction record issued by Haraya Aklatan Collection.
      </div>
    </div>
    <div style="margin-top: 14px; text-align: right;">
      <button type="button" class="form-btn secondary" style="width: 100%; margin-top: 0;" onclick="closeTransactionReceiptModal()">
        Close Receipt
      </button>
    </div>
  `;
  modal.classList.add('open');
};

window.closeTransactionReceiptModal = function () {
  const modal = document.getElementById('tx-receipt-modal');
  if (modal) modal.classList.remove('open');
};