// frontend/receipt-display.js
// Handles Step 1: Order Summary, In-Modal Wishlist Add-Book Picker (Wishlist Only),
// Step 2: QR Code Payment Release & Confirmation (via payment-qr.js), & Step 3: Final E-Receipt
// Synced with 7, 15, 30, 60, and 90 Days exact-time rental tiers
// Notifies customer-uploaders by "username" only (data-privacy safe) on rental, and tracks monthly End-of-Month payouts

const MAX_BOOKS_PER_ORDER = 5;
let checkoutCartItems = [];
let modalWishlistSelectedIds = new Set();
let finalizedReceiptData = null;

function generateCompositeOrderId(customerId, bookId, dateObj = new Date()) {
    const custDigits = String(customerId || '').replace(/\D/g, '');
    const part1 = custDigits.slice(-3).padStart(3, '0');
    const bookDigits = String(bookId || '').replace(/\D/g, '');
    const part2 = bookDigits.slice(-3).padStart(3, '0');
    const timeCode =
        (dateObj.getDate() * 100 +
            dateObj.getHours() * 60 +
            dateObj.getMinutes() * 10 +
            dateObj.getSeconds()) %
        1000;
    const part3 = String(timeCode).padStart(3, '0');
    return `${part1}${part2}${part3}`;
}

function getCleanBookId(book) {
    if (!book) return 'BK-001';
    const raw = String(book.bookId || '');
    if (raw.toUpperCase().startsWith('BK-')) return raw.toUpperCase();
    const num = String(book.id || 1).replace(/\D/g, '') || '1';
    return `BK-${num.padStart(3, '0')}`;
}

function formatReadableDateTime(dateObj) {
    if (typeof window.formatLocalDateTime === 'function') {
        return window.formatLocalDateTime(dateObj);
    }
    return dateObj.toLocaleString('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

function getLocalISODateString(dateObj) {
    if (typeof window.formatLocalISODate === 'function') {
        return window.formatLocalISODate(dateObj);
    }
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function calculateExactDueDate(startObj, durationLabel, daysFallback) {
    const startMs = startObj.getTime();
    if (typeof window.computeRentalExpiresAt === 'function') {
        const expMs = window.computeRentalExpiresAt(startMs, durationLabel || daysFallback);
        if (expMs) return new Date(expMs);
    }
    if (typeof durationLabel === 'string' && /month/i.test(durationLabel)) {
        const months = parseInt(durationLabel, 10) || 1;
        const due = new Date(startMs);
        const origDay = due.getDate();
        due.setMonth(due.getMonth() + months);
        if (due.getDate() < origDay) due.setDate(0);
        return due;
    }
    const days = Number(daysFallback) || parseInt(durationLabel, 10) || 7;
    return new Date(startMs + days * 86400000);
}

function getCheckoutCustomerInfo() {
    const username = (sessionStorage.getItem('loggedInUser') || '').trim();
    const normUser = username.replace(/^@+/, '').replace(/_/g, ' ').toLowerCase();
    const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
    let localUsers = [];
    let backupProfiles = [];

    try {
        localUsers = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
    } catch (e) {}
    try {
        backupProfiles = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
    } catch (e) {}

    const allSources = [...backupProfiles, ...storeUsers, ...localUsers];
    const found = allSources.find((u) => {
        if (!u || !u.username) return false;
        const uClean = String(u.username).replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
        return uClean === normUser || String(u.username).trim().toLowerCase() === username.toLowerCase();
    });

    const firstName =
        (found && found.firstName) ||
        sessionStorage.getItem('loggedInFirstName') ||
        sessionStorage.getItem('temp_firstname') ||
        '';
    const lastName =
        (found && found.lastName) ||
        sessionStorage.getItem('loggedInLastName') ||
        sessionStorage.getItem('temp_lastname') ||
        '';
    const fullName = `${firstName} ${lastName}`.trim() || (found && found.fullName) || 'Verified Customer';
    const customerId =
        (found && (found.customerId || found.userId)) ||
        sessionStorage.getItem('loggedInCustomerId') ||
        'CUST-100001';

    return {
        customerId: String(customerId).toUpperCase(),
        username: (found && found.username) || username || 'Customer',
        fullName: fullName,
        ageGroup: sessionStorage.getItem('ageGroup') || (found && found.ageGroup) || 'ADULT'
    };
}

function getMonthKeyFromMs(ms) {
    const d = new Date(ms);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
}

function recordUploaderMonthlyRentalEntry(cleanOwnerLower, item, renterUsername, nowMs) {
    const ledgerKey = `haraya_uploader_rentals_${cleanOwnerLower}`;
    const monthKey = getMonthKeyFromMs(nowMs);
    const totalPrice = Number(item.price) || 0;
    const systemFee = Number((totalPrice * 0.1).toFixed(2));
    const ownerShare = Number((totalPrice - systemFee).toFixed(2));

    let entries = [];
    try {
        const raw = localStorage.getItem(ledgerKey);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) entries = parsed;
    } catch (e) {
        entries = [];
    }

    const entryId = `${item.orderId}_${item.bookId}`.toUpperCase();
    if (!entries.some((e) => e && String(e.entryId || '').toUpperCase() === entryId)) {
        entries.push({
            entryId: entryId,
            orderId: item.orderId,
            bookId: item.bookId,
            title: item.title,
            duration: item.duration,
            renterUsername: renterUsername,
            rentedAt: nowMs,
            monthKey: monthKey,
            rentalAmount: totalPrice,
            systemFee: systemFee,
            ownerShare: ownerShare,
            payoutStatus: 'PENDING_END_OF_MONTH'
        });
        try {
            localStorage.setItem(ledgerKey, JSON.stringify(entries));
        } catch (e) {}
    }

    return { totalPrice, systemFee, ownerShare, monthKey };
}

function notifyBookOwnerAboutRental(item, renterInfo, nowMs) {
    if (!item || !item.book) return;
    const b = item.book;

    let ownerUsername = String(b.submittedByUsername || b.submittedBy || '').trim();
    if (!ownerUsername && b.submissionId && typeof window.getBookSubmissions === 'function') {
        const matchedSub = window.getBookSubmissions().find(
            (s) => s && String(s.submissionId) === String(b.submissionId)
        );
        if (matchedSub && matchedSub.submittedByUsername) {
            ownerUsername = String(matchedSub.submittedByUsername).trim();
        }
    }

    const cleanOwner = ownerUsername.replace(/^@+/, '').trim().toLowerCase();
    if (!cleanOwner) return;

    const renterHandle = renterInfo && renterInfo.username
        ? String(renterInfo.username).replace(/^@+/, '').trim()
        : 'reader';

    const { totalPrice, systemFee, ownerShare } = recordUploaderMonthlyRentalEntry(
        cleanOwner,
        item,
        renterHandle,
        nowMs
    );

    const title = `Your Uploaded Book Was Rented (${item.bookId})`;
    const message = `Your book "${item.title}" has been rented by "${renterHandle}" (${item.duration} — ₱${totalPrice.toFixed(2)}). Your 90% share: ₱${ownerShare.toFixed(2)} (10% system fee: ₱${systemFee.toFixed(2)}). Payout is processed automatically at the end of the month.`;
    const evtId = `OWNER_RENTAL_${item.orderId}_${item.bookId}`.toUpperCase();

    const targetKeys = Array.from(
        new Set([
            `haraya_notifs_v2_${cleanOwner}`,
            ownerUsername ? `haraya_notifs_v2_${ownerUsername.toLowerCase()}` : ''
        ])
    ).filter(Boolean);

    targetKeys.forEach((notifKey) => {
        try {
            const existing = JSON.parse(localStorage.getItem(notifKey) || '[]');
            const list = Array.isArray(existing) ? existing : [];
            if (list.some((n) => n && n.eventId === evtId)) return;
            list.unshift({
                id: `NTF-${nowMs}-${Math.floor(Math.random() * 1000)}`,
                eventId: evtId,
                title: title,
                message: message,
                createdAt: nowMs,
                read: false
            });
            localStorage.setItem(notifKey, JSON.stringify(list));
        } catch (e) {}
    });

    const serverNotif = {
        id: `NTF-${nowMs}-${Math.floor(Math.random() * 1000)}`,
        eventId: evtId,
        type: 'owner_rental',
        title: title,
        message: message,
        createdAt: nowMs,
        timestamp: nowMs,
        read: false,
        recipientUsername: cleanOwner
    };
    if (typeof window.pushServerNotification === 'function') {
        Promise.resolve(window.pushServerNotification(serverNotif)).catch(() => {});
    } else if (window.HARAYA_API_BASE) {
        fetch(`${window.HARAYA_API_BASE}/api/notifications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(serverNotif)
        }).catch(() => {});
    }
}

function createOrderItemPayload(book, chosenTier, tierIndex = 0, referenceDate = new Date()) {
    const tiers =
        typeof getBookPricingTiers === 'function'
            ? getBookPricingTiers(book)
            : [
                  { duration: '7 Days', days: 7, price: 85 },
                  { duration: '15 Days', days: 15, price: 150 },
                  { duration: '30 Days', days: 30, price: 250 },
                  { duration: '60 Days', days: 60, price: 450 },
                  { duration: '90 Days', days: 90, price: 600 }
              ];
    const activeTier = chosenTier || tiers[tierIndex] || tiers[0];
    const isMonth = typeof activeTier.duration === 'string' && /month/i.test(activeTier.duration);
    const days = activeTier.days || (isMonth ? 30 : parseInt(activeTier.duration, 10) || 7);
    const startObj = new Date(referenceDate.getTime());
    const dueObj = calculateExactDueDate(startObj, activeTier.duration, days);

    return {
        book: book,
        bookId: getCleanBookId(book),
        title: book.title || 'Untitled',
        author: book.author || 'Unknown Author',
        genre: book.genre || book.category || 'General',
        cover:
            book.cover ||
            'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400',
        tiers: tiers,
        selectedTierIndex: tierIndex,
        duration: activeTier.duration,
        days: days,
        price: Number(activeTier.price) || 0,
        startDateISO: getLocalISODateString(startObj),
        dueDateISO: getLocalISODateString(dueObj),
        startReadable: formatReadableDateTime(startObj),
        dueReadable: formatReadableDateTime(dueObj),
        startAt: startObj.getTime(),
        expiresAt: dueObj.getTime()
    };
}

window.previewOrderBookCoverOnRight = function (bookKey) {
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const book = catalog.find((b) =>
        typeof window.booksMatchId === 'function'
            ? window.booksMatchId(b, bookKey)
            : String(b.bookId || b.id) === String(bookKey) || String(b.id) === String(bookKey)
    );
    if (!book) return;
    const coverImg = document.querySelector('.zoomed-cover-img');
    if (coverImg && book.cover) {
        coverImg.src = book.cover;
        coverImg.alt = book.title || 'Book Cover';
    }
};

window.openOrderSummaryView = function (book, chosenTier, tierIdx = 0) {
    if (!book || !chosenTier) return;
    checkoutCartItems = [createOrderItemPayload(book, chosenTier, tierIdx)];
    renderOrderSummaryDOM();
};

window.openOrderSummaryWithBooks = function (booksArray) {
    if (!Array.isArray(booksArray) || !booksArray.length) return;
    checkoutCartItems = [];
    booksArray.slice(0, MAX_BOOKS_PER_ORDER).forEach((book) => {
        const tiers = typeof getBookPricingTiers === 'function' ? getBookPricingTiers(book) : [];
        checkoutCartItems.push(createOrderItemPayload(book, tiers[0], 0));
    });
    const primaryBook = checkoutCartItems[0].book;
    ensureBookModalDOM();
    activeModalBook = primaryBook;
    renderBookModalContent();
    renderOrderSummaryDOM();
    const modal = document.getElementById('book-split-modal');
    if (modal) {
        requestAnimationFrame(() => modal.classList.add('open'));
    }
};

window.updateOrderSummaryItemDuration = function (itemIdx, newTierIdxStr) {
    const item = checkoutCartItems[itemIdx];
    if (!item) return;
    const tierIdx = parseInt(newTierIdxStr, 10) || 0;
    const chosenTier = item.tiers[tierIdx] || item.tiers[0];
    checkoutCartItems[itemIdx] = createOrderItemPayload(item.book, chosenTier, tierIdx);
    previewOrderBookCoverOnRight(item.book.bookId || item.book.id);
    renderOrderSummaryDOM();
};

window.removeBookFromOrderSummary = function (idx) {
    if (checkoutCartItems.length <= 1) return;
    checkoutCartItems.splice(idx, 1);
    if (checkoutCartItems[0]) {
        previewOrderBookCoverOnRight(checkoutCartItems[0].book.bookId || checkoutCartItems[0].book.id);
    }
    renderOrderSummaryDOM();
};

/* ================= IN-MODAL WISHLIST PICKER (STRICTLY WISHLIST ONLY) ================= */
window.openInModalWishlistPicker = function () {
    if (checkoutCartItems.length >= MAX_BOOKS_PER_ORDER) return;
    modalWishlistSelectedIds.clear();
    renderInModalWishlistPickerDOM();
};

window.toggleInModalWishlistCheck = function (bookKey, event) {
    if (event) event.stopPropagation();
    const keyStr = String(bookKey);
    previewOrderBookCoverOnRight(keyStr);
    if (modalWishlistSelectedIds.has(keyStr)) {
        modalWishlistSelectedIds.delete(keyStr);
    } else {
        if (checkoutCartItems.length + modalWishlistSelectedIds.size >= MAX_BOOKS_PER_ORDER) {
            alert(`You can only order up to ${MAX_BOOKS_PER_ORDER} books together.`);
            return;
        }
        modalWishlistSelectedIds.add(keyStr);
    }
    renderInModalWishlistPickerDOM();
};

window.deleteInModalWishlistSelected = function () {
    if (modalWishlistSelectedIds.size === 0) return;
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const selectedBookObjs = Array.from(modalWishlistSelectedIds)
        .map((k) =>
            catalog.find((b) =>
                typeof window.booksMatchId === 'function'
                    ? window.booksMatchId(b, k)
                    : String(b.bookId || b.id) === String(k)
            )
        )
        .filter(Boolean);

    if (Array.isArray(userLib.wishlist)) {
        userLib.wishlist = userLib.wishlist.filter(
            (wId) =>
                !selectedBookObjs.some((b) => window.booksMatchId(b, wId)) &&
                !modalWishlistSelectedIds.has(String(wId))
        );
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}

    const cid = String(
        sessionStorage.getItem('loggedInCustomerId') ||
        sessionStorage.getItem('loggedInUser') ||
        ''
    ).trim().toUpperCase();
    if (cid && window.HARAYA_API_BASE) {
        Array.from(modalWishlistSelectedIds).forEach((removedId) => {
            fetch(`${window.HARAYA_API_BASE}/api/wishlist/toggle`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customerId: cid, bookId: String(removedId) })
            }).catch(() => {});
        });
    }

    modalWishlistSelectedIds.clear();
    renderInModalWishlistPickerDOM();
    if (typeof renderApp === 'function') renderApp();
};

window.rentFromInModalWishlistToSummary = function () {
    if (modalWishlistSelectedIds.size === 0) return;
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    modalWishlistSelectedIds.forEach((id) => {
        if (checkoutCartItems.length >= MAX_BOOKS_PER_ORDER) return;
        const book = catalog.find((b) =>
            typeof window.booksMatchId === 'function'
                ? window.booksMatchId(b, id)
                : String(b.bookId || b.id) === String(id) || String(b.id) === String(id)
        );
        if (book) {
            const exists = checkoutCartItems.some((item) =>
                typeof window.booksMatchId === 'function'
                    ? window.booksMatchId(item.book, book.bookId || book.id)
                    : String(item.book.bookId || item.book.id) === String(book.bookId || book.id)
            );
            if (!exists) {
                const tiers = typeof getBookPricingTiers === 'function' ? getBookPricingTiers(book) : [];
                checkoutCartItems.push(createOrderItemPayload(book, tiers[0], 0));
            }
        }
    });
    modalWishlistSelectedIds.clear();
    renderOrderSummaryDOM();
};

function renderInModalWishlistPickerDOM() {
    const leftPanel = document.querySelector('.book-split-left');
    if (!leftPanel) return;

    const catalog = (typeof getCatalog === 'function' ? getCatalog() : []).filter((b) =>
        typeof isAllowedForAge === 'function' ? isAllowedForAge(b) : true
    );
    const activeBooks =
        typeof getActiveRentedBooksForUser === 'function'
            ? getActiveRentedBooksForUser(catalog)
            : [];

    const isInOrderOrActive = (book) => {
        const inOrder = checkoutCartItems.some((item) =>
            typeof window.booksMatchId === 'function'
                ? window.booksMatchId(item.book, book.bookId || book.id)
                : String(item.book.bookId || item.book.id) === String(book.bookId || book.id)
        );
        const inActive = activeBooks.some((ab) =>
            typeof window.booksMatchId === 'function'
                ? window.booksMatchId(ab, book.bookId || book.id)
                : String(ab.bookId || ab.id) === String(book.bookId || book.id)
        );
        return inOrder || inActive;
    };

    const resolvedWish =
        typeof window.resolveWishlistBooks === 'function' ? window.resolveWishlistBooks() : [];
    const wishBooks = resolvedWish.filter((b) => !isInOrderOrActive(b));
    const selectedCount = modalWishlistSelectedIds.size;
    const totalSlotsUsed = checkoutCartItems.length + selectedCount;
    const fallbackCover =
        typeof DEFAULT_COVER !== 'undefined'
            ? DEFAULT_COVER
            : 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

    leftPanel.innerHTML = `
        <div class="book-detail-scroll">
            <div class="receipt-top-bar">
                <button type="button" class="receipt-back-btn" onclick="renderOrderSummaryDOM()">← Back to Order Summary</button>
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="receipt-step-tag">Wishlist (${totalSlotsUsed}/${MAX_BOOKS_PER_ORDER} Books)</span>
                    ${selectedCount > 0 && wishBooks.length > 0
                        ? `
                            <button type="button" class="wishlist-trash-btn" onclick="deleteInModalWishlistSelected()" title="Delete Selected from Wishlist">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                </svg>
                            </button>
                        `
                        : ''
                    }
                </div>
            </div>
            <h2 class="receipt-heading">Select from Your Wishlist</h2>
            <p class="receipt-subtext">
                ${wishBooks.length > 0
                    ? 'Check the book(s) from your Wishlist to add to your order, then click <strong>Rent</strong> below to return to your updated Order Summary.'
                    : 'Your Wishlist is currently empty.'}
            </p>
            <div style="flex: 1; overflow-y: auto; padding-right: 4px;">
                ${wishBooks.length === 0
                    ? ''
                    : wishBooks
                          .map((b) => {
                              const bookKey = String(b.bookId || b.id);
                              const cleanId = getCleanBookId(b);
                              const isChecked = modalWishlistSelectedIds.has(bookKey);
                              const tiers =
                                  typeof getBookPricingTiers === 'function'
                                      ? getBookPricingTiers(b)
                                      : [{ duration: '7 Days', price: 85 }];
                              const defaultTier = tiers[0];

                              return `
                                  <div class="checkout-item-card ${isChecked ? 'wishlist-checked-card' : ''}"
                                      style="cursor: pointer;"
                                      onclick="toggleInModalWishlistCheck('${bookKey.replace(/'/g, "\\'")}', event)">
                                      <div class="wishlist-check-box ${isChecked ? 'checked' : ''}" style="position: static; flex-shrink: 0;">
                                          ${isChecked ? '✓' : ''}
                                      </div>
                                      <img src="${b.cover || fallbackCover}" alt="${b.title}" class="checkout-item-thumb" onerror="this.src='${fallbackCover}'">
                                      <div class="checkout-item-info">
                                          <div class="checkout-item-title">
                                              ${b.title} <span style="font-size:0.78rem; color:var(--text-muted); font-family:monospace;">(${cleanId})</span>
                                          </div>
                                          <div class="checkout-item-sub">${b.author} • ${b.genre || b.category || 'General'}</div>
                                          <div class="checkout-item-price-row">
                                              <span class="checkout-item-price">₱${Number(defaultTier.price).toFixed(2)}</span>
                                              <span class="checkout-item-qty">Starts at ${defaultTier.duration}</span>
                                          </div>
                                      </div>
                                  </div>
                              `;
                          })
                          .join('')
                }
            </div>
            <div class="checkout-Sticky-footer" style="margin-top: auto;">
                <div class="checkout-footer-total">
                    <span class="footer-total-label">Selected to Add</span>
                    <span class="footer-total-amount" style="font-size: 1.1rem;">${selectedCount} Book${selectedCount === 1 ? '' : 's'}</span>
                </div>
                <button type="button" class="form-btn confirm-order-btn" onclick="rentFromInModalWishlistToSummary()" ${selectedCount === 0 ? 'disabled' : ''}>
                    Rent (${selectedCount}) → Order Summary
                </button>
            </div>
        </div>
    `;
}

/* ================= STEP 1: ORDER SUMMARY VIEW ================= */
function renderOrderSummaryDOM() {
    const leftPanel = document.querySelector('.book-split-left');
    if (!leftPanel || !checkoutCartItems.length) return;

    const cust = getCheckoutCustomerInfo();
    const totalAmount = checkoutCartItems.reduce((sum, item) => sum + item.price, 0);
    const count = checkoutCartItems.length;

    leftPanel.innerHTML = `
        <div class="book-detail-scroll">
            <div class="receipt-top-bar">
                <button type="button" class="receipt-back-btn" onclick="renderBookModalContent()">← Back to Book Details</button>
                <span class="receipt-step-tag">Step 1 of 3 • Order Summary (${count}/${MAX_BOOKS_PER_ORDER})</span>
            </div>
            <h2 class="receipt-heading">Review Your Rental Order</h2>
            <p class="receipt-subtext">Please verify or edit your rental duration and order details before proceeding to QR code payment (up to ${MAX_BOOKS_PER_ORDER} books per order).</p>

            ${checkoutCartItems
                .map(
                    (item, idx) => `
                        <div class="checkout-item-card" style="position:relative; cursor:pointer;"
                            onclick="previewOrderBookCoverOnRight('${String(item.book.bookId || item.book.id).replace(/'/g, "\\'")}')">
                            <img src="${item.cover}" alt="${item.title}" class="checkout-item-thumb"
                                onerror="this.src='https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400'">
                            <div class="checkout-item-info">
                                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                                    <div class="checkout-item-title">
                                        ${item.title} <span style="font-size:0.78rem; color:var(--text-muted); font-family:monospace;">(${item.bookId})</span>
                                    </div>
                                    ${count > 1
                                        ? `<button type="button" onclick="event.stopPropagation(); removeBookFromOrderSummary(${idx})"
                                            style="background:none; border:none; color:var(--status-err); font-size:1rem; font-weight:700; cursor:pointer; line-height:1;" title="Remove Book">×</button>`
                                        : ''}
                                </div>
                                <div class="checkout-item-sub">${item.author} • ${item.genre}</div>
                                <div class="checkout-item-price-row" style="gap: 10px; flex-wrap: wrap;">
                                    <span class="checkout-item-price">₱${item.price.toFixed(2)}</span>
                                    <div style="display:flex; align-items:center; gap:6px;" onclick="event.stopPropagation()">
                                        <span style="font-size:0.74rem; color:var(--text-muted);">Duration:</span>
                                        <select class="summary-duration-select" onchange="updateOrderSummaryItemDuration(${idx}, this.value)">
                                            ${item.tiers
                                                .map(
                                                    (t, tIdx) => `
                                                        <option value="${tIdx}" ${tIdx === item.selectedTierIndex ? 'selected' : ''}>
                                                            1x (${t.duration}) — ₱${Number(t.price).toFixed(2)}
                                                        </option>
                                                    `
                                                )
                                                .join('')}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `
                )
                .join('')}

            <div class="relocated-add-book-row">
                ${count < MAX_BOOKS_PER_ORDER
                    ? `<button type="button" class="add-second-book-btn" onclick="openInModalWishlistPicker()" title="Add another book from your Wishlist">+ Add Book</button>`
                    : `<span style="font-size:0.76rem; color:var(--text-muted); font-weight:600;">Max ${MAX_BOOKS_PER_ORDER}/${MAX_BOOKS_PER_ORDER} Books Reached</span>`}
            </div>

            <div class="checkout-section-box">
                <div class="checkout-box-header">
                    <span>Rental Period & Access</span>
                    <span class="checkout-badge-instant">Instant Digital Access</span>
                </div>
                ${checkoutCartItems
                    .map(
                        (item) => `
                            <div class="checkout-schedule-card" style="margin-bottom:8px;">
                                <div class="schedule-date-range">${item.title}: ${item.startReadable} – ${item.dueReadable}</div>
                                <div class="schedule-sub">Standard Digital Library Pass • Auto-expires after ${item.duration}</div>
                            </div>
                        `
                    )
                    .join('')}
            </div>

            <div class="checkout-section-box">
                <div class="checkout-info-row">
                    <span>Customer ID</span>
                    <strong style="font-family: monospace;">${cust.customerId}</strong>
                </div>
                <div class="checkout-info-row">
                    <span>Customer Name</span>
                    <strong>${cust.fullName}</strong>
                </div>
                <div class="checkout-info-row">
                    <span>Username</span>
                    <strong style="font-family: monospace;">${cust.username}</strong>
                </div>
                <div class="checkout-info-row">
                    <span>Payment Method</span>
                    <strong>QR Code (QRPh / GCash / Maya)</strong>
                </div>
                <div class="checkout-info-row total-line">
                    <span>Total (${count} Book Rental${count > 1 ? 's' : ''})</span>
                    <strong class="checkout-total-highlight">₱${totalAmount.toFixed(2)}</strong>
                </div>
            </div>

            <div class="checkout-Sticky-footer" style="margin-top: auto;">
                <div class="checkout-footer-total">
                    <span class="footer-total-label">Total Payment</span>
                    <span class="footer-total-amount">₱${totalAmount.toFixed(2)}</span>
                </div>
                <button type="button" class="form-btn confirm-order-btn" onclick="proceedToQRPayment()">
                    Confirm Order
                </button>
            </div>
        </div>
    `;
}

/* ================= STEP 2: RELEASE QR CODE FOR PAYMENT ================= */
window.proceedToQRPayment = function () {
    if (!checkoutCartItems.length) return;
    const totalAmount = checkoutCartItems.reduce((sum, item) => sum + item.price, 0);

    if (typeof window.openQRPaymentView === 'function') {
        window.openQRPaymentView({
            totalAmount: totalAmount,
            itemCount: checkoutCartItems.length,
            onBack: function () {
                renderOrderSummaryDOM();
            },
            onPaymentConfirmed: function (paymentMeta) {
                window.confirmRentalOrder(paymentMeta);
            }
        });
    } else {
        window.confirmRentalOrder({
            paymentMethod: 'QRPh QR',
            paymentRef: 'PAY-' + Date.now().toString().slice(-6),
            paidAmount: totalAmount,
            paidAt: new Date().toISOString()
        });
    }
};

/* ================= STEP 3: FINALIZE ORDER & ISSUE OFFICIAL E-RECEIPT ================= */
window.confirmRentalOrder = async function (paymentMeta = null) {
    if (!checkoutCartItems.length) return;
    const cust = getCheckoutCustomerInfo();
    const nowObj = new Date();
    const nowMs = nowObj.getTime();
    const timestamp = formatReadableDateTime(nowObj);

    const paymentMethod = (paymentMeta && paymentMeta.paymentMethod) || 'QRPh QR';
    const paymentRef = (paymentMeta && paymentMeta.paymentRef) || `PAY-${String(nowMs).slice(-6)}`;

    if (!Array.isArray(userLib.rentals)) userLib.rentals = [];
    const updatedOrders = typeof getOrders === 'function' ? getOrders() : [];
    const generatedOrderIds = [];

    checkoutCartItems.forEach((item, index) => {
        const exactStart = new Date(nowMs);
        const exactDue = calculateExactDueDate(exactStart, item.duration, item.days);

        item.startDateISO = getLocalISODateString(exactStart);
        item.dueDateISO = getLocalISODateString(exactDue);
        item.startReadable = formatReadableDateTime(exactStart);
        item.dueReadable = formatReadableDateTime(exactDue);
        item.startAt = exactStart.getTime();
        item.expiresAt = exactDue.getTime();

        const itemOrderId = generateCompositeOrderId(
            cust.customerId,
            item.bookId,
            new Date(nowMs + index * 1000)
        );
        item.orderId = itemOrderId;
        generatedOrderIds.push(itemOrderId);

        userLib.rentals = userLib.rentals.filter((r) =>
            typeof window.booksMatchId === 'function'
                ? !window.booksMatchId(item.book, r.bookId)
                : String(r.bookId) !== String(item.book.bookId || item.book.id)
        );

        userLib.rentals.push({
            orderId: itemOrderId,
            bookId: item.book.bookId || item.book.id,
            duration: item.duration,
            price: item.price,
            startAt: item.startAt,
            expiresAt: item.expiresAt,
            paymentMethod: paymentMethod,
            paymentRef: paymentRef,
            finished: false
        });

        if (Array.isArray(userLib.wishlist)) {
            userLib.wishlist = userLib.wishlist.filter((wId) =>
                typeof window.booksMatchId === 'function'
                    ? !window.booksMatchId(item.book, wId)
                    : String(wId) !== String(item.book.bookId || item.book.id)
            );
        }

        updatedOrders.push({
            orderId: itemOrderId,
            customerId: cust.customerId,
            customerName: cust.fullName,
            username: cust.username,
            bookId: item.book.bookId || item.bookId,
            date: item.startDateISO,
            duration: item.duration,
            dueDate: item.dueDateISO,
            startAt: item.startAt,
            expiresAt: item.expiresAt,
            startReadable: item.startReadable,
            dueReadable: item.dueReadable,
            totalAmount: item.price,
            paymentMethod: paymentMethod,
            paymentRef: paymentRef,
            status: 'Active'
        });

        notifyBookOwnerAboutRental(item, cust, nowMs);
    });

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}

    if (typeof saveOrders === 'function') {
        await saveOrders(updatedOrders);
    }

    const totalPaid = checkoutCartItems.reduce((sum, i) => sum + i.price, 0);
    const titlesJoined = checkoutCartItems.map((i) => `"${i.title}" (${i.orderId})`).join(', ');
    const orderIdHeaderLabel =
        generatedOrderIds.length > 1
            ? `Order IDs: ${generatedOrderIds.join(', ')}`
            : `Order ID ${generatedOrderIds[0]}`;

    if (typeof window.pushUniqueNotification === 'function') {
        window.pushUniqueNotification({
            eventId: `PURCHASE_${generatedOrderIds.join('_')}`,
            title: `Book Rental Confirmed (${orderIdHeaderLabel})`,
            message: `You purchased a rental for ${titlesJoined} via ${paymentMethod} (Ref: ${paymentRef}) — Total Paid: ₱${totalPaid.toFixed(2)}.`,
            createdAt: nowMs
        });
        if (typeof updateNotifBadge === 'function') updateNotifBadge();
    }

    finalizedReceiptData = {
        orderId: generatedOrderIds[0],
        orderIds: generatedOrderIds,
        timestamp: timestamp,
        customerId: cust.customerId,
        fullName: cust.fullName,
        username: cust.username,
        paymentMethod: paymentMethod,
        paymentRef: paymentRef,
        items: [...checkoutCartItems],
        totalPaid: totalPaid
    };

    if (typeof window.recordPermanentTransaction === 'function') {
        window.recordPermanentTransaction(finalizedReceiptData);
    }

    renderFinalReceiptView();
    if (typeof renderApp === 'function') renderApp();
};

function renderFinalReceiptView() {
    const leftPanel = document.querySelector('.book-split-left');
    if (!leftPanel || !finalizedReceiptData) return;

    const r = finalizedReceiptData;

    leftPanel.innerHTML = `
        <div class="book-detail-scroll">
            <div class="receipt-top-bar">
                <span class="receipt-step-tag">Step 3 of 3 • Payment Confirmed</span>
            </div>
            <div class="final-receipt-ticket">
                <div class="receipt-stamp-header">
                    <div class="receipt-check-badge">✓</div>
                    <div class="receipt-brand-name">HARAYA AKLATAN COLLECTION</div>
                    <div class="receipt-official-label">OFFICIAL E-RECEIPT</div>
                    <div class="receipt-timestamp" style="margin-top: 6px;">${r.timestamp}</div>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-meta-section">
                    <div class="receipt-line">
                        <span>Customer ID</span>
                        <strong style="font-family: monospace;">${r.customerId}</strong>
                    </div>
                    <div class="receipt-line">
                        <span>Customer Name</span>
                        <strong>${r.fullName}</strong>
                    </div>
                    <div class="receipt-line">
                        <span>Username</span>
                        <strong style="font-family: monospace;">${r.username}</strong>
                    </div>
                    <div class="receipt-line">
                        <span>Payment Method</span>
                        <strong>${r.paymentMethod || 'QRPh QR'}</strong>
                    </div>
                    <div class="receipt-line">
                        <span>Payment Reference</span>
                        <strong style="font-family: monospace;">${r.paymentRef || 'N/A'}</strong>
                    </div>
                    <div class="receipt-line">
                        <span>Payment Status</span>
                        <strong style="color: var(--status-ok);">PAID</strong>
                    </div>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-item-block">
                    ${r.items
                        .map(
                            (item, idx) => `
                                <div class="checkout-item-card" style="margin-bottom: 10px; cursor: pointer;"
                                    onclick="previewOrderBookCoverOnRight('${String(item.book.bookId || item.book.id).replace(/'/g, "\\'")}')">
                                    <img src="${item.cover}" alt="${item.title}" class="checkout-item-thumb"
                                        onerror="this.src='https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400'">
                                    <div class="checkout-item-info">
                                        <div class="checkout-item-title">
                                            ${item.title} <span style="font-size:0.78rem; color:var(--text-muted); font-family:monospace;">(${item.bookId})</span>
                                        </div>
                                        <div class="checkout-item-sub">${item.author} • ${item.genre}</div>
                                        <div class="checkout-item-price-row">
                                            <span class="checkout-item-price">₱${item.price.toFixed(2)}</span>
                                            <span class="checkout-item-qty">1x (${item.duration})</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="receipt-line">
                                    <span>Order ID (${item.bookId})</span>
                                    <strong style="font-family: monospace; color: var(--accent-primary); background: rgba(40, 32, 24, 0.9); border: 1px solid var(--border-brown); padding: 2px 10px; border-radius: 4px;">
                                        ${item.orderId}
                                    </strong>
                                </div>
                                <div class="receipt-line">
                                    <span>Start Date & Time (${item.bookId})</span>
                                    <strong>${item.startReadable}</strong>
                                </div>
                                <div class="receipt-line" style="margin-bottom: ${idx < r.items.length - 1 ? '16px' : '8px'};">
                                    <span>Expiration / Due Date (${item.bookId})</span>
                                    <strong>${item.dueReadable}</strong>
                                </div>
                            `
                        )
                        .join('')}
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-total-block">
                    <div class="receipt-line">
                        <span>Subtotal (${r.items.length} Item${r.items.length > 1 ? 's' : ''})</span>
                        <span>₱${r.totalPaid.toFixed(2)}</span>
                    </div>
                    <div class="receipt-line grand-total">
                        <span>TOTAL PAID</span>
                        <span>₱${r.totalPaid.toFixed(2)}</span>
                    </div>
                </div>
                <div class="receipt-footer-note">
                    Thank you for renting with Haraya Aklatan Collection. Your book${r.items.length > 1 ? 's are' : ' is'} now available in your <strong>Current Reads</strong> and <strong>Library</strong>.
                </div>
            </div>
            <div class="book-action-row" style="margin-top: 16px;">
                <button type="button" class="form-btn" onclick="closeBookDisplay(); navigateTo('collection', false);">
                    Go to Current Reads
                </button>
                <button type="button" class="form-btn secondary" onclick="closeBookDisplay()">
                    Close Receipt
                </button>
            </div>
        </div>
    `;
}
