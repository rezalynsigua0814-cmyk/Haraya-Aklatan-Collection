// frontend/book-display.js
// Split-screen Book Display: Left Half = Book Details (with General Rating + Rate Button + Clickable Author Bio)
// & Dedicated Comments/Ratings View displaying Commenter Profile Picture + @username (filtering out hidden reviews);
// Right Half = Zoomed Cover; with Section-Scoped Side-by-Side Previous/Next Arrows, Availability Guard, & 7/15/30/60/90 Day Tiers[cite: 301]
var activeModalBook = null;
var selectedTierIndex = 0;

(function () {
  let activeSectionBookKeys = null;
  let pendingSectionBookKeys = null;
  let pendingSectionTimestamp = 0;
  let bookModalLeftObserver = null;
  let selectedReviewRating = 0;
  let editingReviewId = null;

  const BOOK_REVIEWS_STORAGE_KEY = 'haraya_book_reviews_v1';
  const FALLBACK_COVER = 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=600';
  const REVIEW_AVATAR_DIRS = [
    '../shared/avatars/',
    '../shared/avatars.jpg/',
    '../shared/avatars.png/'
  ];

  const RATING_LABELS = {
    1: '1/5 — Poor',
    2: '2/5 — Fair',
    3: '3/5 — Good',
    4: '4/5 — Great',
    5: '5/5 — Excellent'
  };

  function injectBookDisplayStyles() {
    if (document.getElementById('book-display-nav-styles')) return;
    const style = document.createElement('style');
    style.id = 'book-display-nav-styles';
    style.textContent = `
      @media (min-width: 861px) {
        .book-split-dialog {
          width: calc(100vw - 152px);
          max-width: 1320px;
        }
      }

      .book-nav-arrow {
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        z-index: 15;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: rgba(20, 16, 13, 0.94);
        border: 1.5px solid var(--border-brown);
        color: var(--text-cream);
        font-size: 1.55rem;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.85);
        transition: all 0.22s ease;
        user-select: none;
      }

      .book-nav-arrow:hover {
        background: var(--btn-brown);
        border-color: var(--accent-primary);
        color: var(--accent-primary);
        box-shadow: 0 0 14px var(--accent-glow), 0 8px 24px rgba(0, 0, 0, 0.9);
        transform: translateY(-50%) scale(1.08);
      }

      .book-nav-arrow.prev {
        left: 16px;
      }

      .book-nav-arrow.next {
        right: 16px;
      }

      .book-nav-arrow.hidden {
        display: none !important;
      }

      @media (max-width: 860px) {
        .book-nav-arrow {
          width: 40px;
          height: 40px;
          font-size: 1.25rem;
          background: rgba(14, 11, 9, 0.92);
        }
        .book-nav-arrow.prev {
          left: 8px;
        }
        .book-nav-arrow.next {
          right: 8px;
        }
      }

      /* TOP HEADER ROW IN BOOK DETAILS: GENRE PILL + GENERAL RATING + RATE ICON BUTTON */
      .book-detail-top-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 10px;
      }

      .book-detail-top-row .book-detail-meta-pill {
        margin-bottom: 0;
      }

      .book-detail-rating-group {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .book-general-rating-display {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 11px;
        background: rgba(22, 18, 15, 0.92);
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-radius: 8px;
        white-space: nowrap;
      }

      .general-rating-stars {
        color: #d99b52;
        font-size: 0.9rem;
        letter-spacing: 1px;
        line-height: 1;
      }

      .general-rating-value {
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--text-cream);
      }

      .general-rating-max {
        font-size: 0.72rem;
        font-weight: 500;
        color: var(--text-muted);
      }

      .book-reviews-icon-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        background: rgba(28, 22, 18, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 8px;
        color: var(--text-cream);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
      }

      .book-reviews-icon-btn:hover {
        background: var(--btn-brown);
        border-color: var(--accent-primary);
        color: var(--accent-primary);
        box-shadow: 0 0 10px var(--accent-glow);
      }

      .book-reviews-icon-btn svg {
        color: #d99b52;
        flex-shrink: 0;
      }

      .book-reviews-icon-score {
        color: #d99b52;
        font-weight: 700;
      }

      .book-reviews-icon-count {
        color: var(--text-muted);
        font-size: 0.74rem;
      }

      /* ================= CHAPTERS ONLY READER VIEW ================= */
      .chapter-reader-box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 8px;
      }

      .chapter-reader-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid rgba(140, 98, 57, 0.45);
      }

      .chapter-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
        max-height: calc(92vh - 210px);
        padding-right: 4px;
      }

      .chapter-item-card {
        background: rgba(22, 18, 15, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 8px;
        padding: 12px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }

      .chapter-item-num {
        font-family: monospace;
        font-size: 0.75rem;
        color: var(--text-muted);
        text-transform: uppercase;
      }

      .chapter-item-title {
        font-size: 0.92rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-top: 2px;
      }

      /* ================= DEDICATED COMMENTS & RATINGS VIEW ================= */
      .reviews-view-summary-box {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        background: rgba(22, 18, 15, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 12px 16px;
        margin-bottom: 14px;
      }

      .reviews-summary-left {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .reviews-big-score {
        font-size: 1.65rem;
        font-weight: 700;
        color: #d99b52;
        line-height: 1;
      }

      .reviews-summary-stars {
        color: #d99b52;
        font-size: 0.95rem;
        letter-spacing: 1px;
        margin-bottom: 2px;
      }

      .reviews-summary-sub {
        font-size: 0.76rem;
        color: var(--text-muted);
      }

      .reviews-book-mini-tag {
        font-size: 0.76rem;
        color: var(--text-muted);
        text-align: right;
      }

      .reviews-book-mini-tag strong {
        display: block;
        color: var(--text-cream);
        font-size: 0.86rem;
      }

      .review-form-box {
        background: rgba(22, 18, 15, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 14px;
      }

      .review-composer-profile {
        display: flex;
        align-items: center;
        gap: 10px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(140, 98, 57, 0.28);
      }

      .review-composer-meta {
        display: flex;
        flex-direction: column;
        gap: 1px;
      }

      .review-composer-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text-muted);
        font-weight: 600;
      }

      .review-composer-username {
        font-size: 0.84rem;
        font-weight: 700;
        font-family: monospace;
        color: var(--text-cream);
      }

      .review-avatar-circle {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        border: 1.5px solid var(--border-brown);
        background: rgba(35, 28, 22, 0.95);
        overflow: hidden;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--text-muted);
      }

      .review-avatar-circle.sm {
        width: 34px;
        height: 34px;
      }

      .review-avatar-circle img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .review-form-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .review-star-picker {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .review-star-btn {
        background: none;
        border: none;
        font-size: 1.5rem;
        line-height: 1;
        color: rgba(191, 161, 129, 0.35);
        cursor: pointer;
        padding: 2px 3px;
        transition: transform 0.15s ease, color 0.15s ease;
      }

      .review-star-btn:hover {
        transform: scale(1.16);
      }

      .review-star-btn.active,
      .review-star-btn.hover-preview {
        color: #d99b52;
      }

      .review-rating-label {
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--text-muted);
      }

      .review-textarea {
        width: 100%;
        min-height: 82px;
        resize: vertical;
        background: rgba(14, 11, 9, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 6px;
        padding: 10px 12px;
        color: var(--text-cream);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.84rem;
        line-height: 1.5;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }

      .review-textarea::placeholder {
        color: #7a6a60;
      }

      .review-textarea:focus {
        border-color: var(--accent-primary);
        box-shadow: 0 0 8px var(--accent-glow);
      }

      .review-form-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
      }

      .review-form-msg {
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--status-err);
        min-height: 16px;
      }

      .review-form-msg.ok {
        color: var(--status-ok);
      }

      .review-form-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
      }

      .review-submit-btn {
        background: var(--btn-brown);
        border: 1px solid var(--border-brown);
        color: var(--text-cream);
        padding: 8px 16px;
        border-radius: 6px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .review-submit-btn:hover {
        background: var(--btn-brown-hover);
        border-color: var(--accent-primary);
        box-shadow: 0 0 10px var(--accent-glow);
      }

      .review-cancel-btn {
        background: transparent;
        border: 1px solid var(--border-brown);
        color: var(--text-muted);
        padding: 8px 12px;
        border-radius: 6px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .review-cancel-btn:hover {
        color: var(--text-cream);
        border-color: var(--accent-primary);
      }

      .reviews-list-scroll {
        flex: 1;
        overflow-y: auto;
        padding-right: 4px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .review-empty-state {
        text-align: center;
        padding: 26px 16px;
        background: rgba(20, 17, 14, 0.75);
        border: 1px dashed rgba(140, 98, 57, 0.45);
        border-radius: 8px;
        font-size: 0.84rem;
        color: var(--text-muted);
      }

      .review-card {
        background: rgba(20, 16, 13, 0.94);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 8px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .review-card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .review-author-group {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .review-author-identity {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .review-author-user {
        font-size: 0.86rem;
        font-weight: 700;
        color: var(--text-cream);
        font-family: monospace;
      }

      .review-verified-pill {
        font-size: 0.65rem;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 4px;
        background: rgba(75, 181, 67, 0.14);
        border: 1px solid var(--status-ok);
        color: var(--status-ok);
        text-transform: uppercase;
        letter-spacing: 0.4px;
      }

      .review-meta-right {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .review-card-stars {
        color: #d99b52;
        font-size: 0.85rem;
        letter-spacing: 1px;
      }

      .review-card-date {
        font-size: 0.72rem;
        color: var(--text-muted);
      }

      .review-card-comment {
        font-size: 0.84rem;
        color: #ddd6cb;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
        padding-left: 48px;
      }

      @media (max-width: 520px) {
        .review-card-comment {
          padding-left: 0;
        }
      }

      .review-card-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 2px;
      }

      .review-mini-btn {
        background: rgba(35, 27, 21, 0.9);
        border: 1px solid rgba(140, 98, 57, 0.6);
        color: var(--text-muted);
        padding: 3px 9px;
        border-radius: 4px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.7rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .review-mini-btn:hover {
        color: var(--text-cream);
        border-color: var(--accent-primary);
      }

      .review-mini-btn.danger:hover {
        border-color: var(--status-err);
        color: var(--status-err);
      }
    `;
    document.head.appendChild(style);
  }

  injectBookDisplayStyles();

  window.getBookPricingTiers = function (book) {
    if (
      typeof window.normalizeBookPricingTiers === 'function' &&
      book &&
      Array.isArray(book.pricing) &&
      book.pricing.length > 0
    ) {
      return window.normalizeBookPricingTiers(book.pricing);
    }
    if (book && Array.isArray(book.pricing) && book.pricing.length > 0) {
      return book.pricing.map((p) => {
        const dur = p.duration || `${p.days || 7} Days`;
        const isMonth = /month/i.test(dur);
        return {
          duration: dur,
          days: parseInt(p.days, 10) || (isMonth ? 30 : parseInt(dur, 10) || 7),
          price: Number(p.price) || 0
        };
      });
    }
    return [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ];
  };

  window.ensureBookModalDOM = function () {
    if (document.getElementById('book-split-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'book-split-modal';
    modal.className = 'book-split-modal';
    document.body.appendChild(modal);
  };

  function getNavigableCatalogBooks() {
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    return catalog.filter(
      (b) =>
        b &&
        b.available !== false &&
        (typeof isAllowedForAge === 'function' ? isAllowedForAge(b) : true)
    );
  }

  function matchesBookKey(book, key) {
    if (!book || key === undefined || key === null) return false;
    if (typeof window.booksMatchId === 'function') {
      return window.booksMatchId(book, key);
    }
    const target = String(key).trim().toUpperCase();
    return (
      String(book.bookId || '').trim().toUpperCase() === target ||
      String(book.id || '').trim().toUpperCase() === target
    );
  }

  function getBookReviewKey(book) {
    if (!book) return 'BK-001';
    if (typeof getCleanBookId === 'function') {
      return getCleanBookId(book).toUpperCase();
    }
    const raw = String(book.bookId || '').trim().toUpperCase();
    if (raw.startsWith('BK-')) return raw;
    const digits = String(book.id || 1).replace(/\D/g, '') || '1';
    return `BK-${digits.padStart(3, '0')}`;
  }

  function escapeReviewHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeReviewAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatStarsString(ratingValue) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(ratingValue) || 0)));
    return '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
  }

  function formatReviewDate(ts) {
    if (!ts) return '';
    if (typeof window.formatLocalDateTime === 'function') {
      return window.formatLocalDateTime(ts);
    }
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function getReviewDefaultAvatarSVG() {
    return `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
    `;
  }

  function resolveCommenterAvatar(username, customerId, fallbackPhoto) {
    const rawUser = String(username || '').trim();
    const cleanUser = rawUser.replace(/^@+/, '');
    const normUser = cleanUser.replace(/_/g, ' ').toLowerCase();
    const normId = String(customerId || '').trim().toUpperCase();

    const directKeys = [
      rawUser ? `haraya_avatar_${rawUser}` : '',
      cleanUser ? `haraya_avatar_${cleanUser}` : '',
      cleanUser ? `haraya_avatar_@${cleanUser}` : ''
    ].filter(Boolean);

    for (let i = 0; i < directKeys.length; i++) {
      try {
        const val = localStorage.getItem(directKeys[i]);
        if (val) return val;
      } catch (e) {}
    }

    let combined = [];
    try {
      const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
      const localReg = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
      const localProf = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
      combined = [...localProf, ...localReg, ...storeUsers];
    } catch (e) {}

    const matchedUser = combined.find((u) => {
      if (!u) return false;
      const uNorm = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
      return (normUser && uNorm === normUser) || (normId && uId === normId);
    });

    if (matchedUser && matchedUser.photo) {
      return matchedUser.photo;
    }

    return fallbackPhoto || '';
  }

  window.handleReviewAvatarError = function (imgEl) {
    if (!imgEl) return;
    const currentSrc = imgEl.getAttribute('src') || '';
    const match = currentSrc.match(/avatar-\d+\.jpg$/i);
    if (match) {
      const file = match[0];
      const idx = parseInt(imgEl.dataset.fallbackIdx || '0', 10);
      if (idx < REVIEW_AVATAR_DIRS.length) {
        let nextIdx = idx;
        let candidate = REVIEW_AVATAR_DIRS[nextIdx] + file;
        if (candidate === currentSrc && nextIdx + 1 < REVIEW_AVATAR_DIRS.length) {
          nextIdx += 1;
          candidate = REVIEW_AVATAR_DIRS[nextIdx] + file;
        }
        imgEl.dataset.fallbackIdx = String(nextIdx + 1);
        if (candidate !== currentSrc) {
          imgEl.src = candidate;
          return;
        }
      }
    }
    const parent = imgEl.parentElement;
    if (parent) {
      parent.innerHTML = getReviewDefaultAvatarSVG();
    }
  };

  function buildReviewAvatarHTML(photoSrc, cleanUsername, extraClass) {
    const cls = 'review-avatar-circle' + (extraClass ? ' ' + extraClass : '');
    if (photoSrc) {
      return `
        <span class="${cls}">
          <img src="${escapeReviewAttr(photoSrc)}" alt="@${escapeReviewAttr(cleanUsername || 'Reader')}" onerror="handleReviewAvatarError(this)">
        </span>
      `;
    }
    return `<span class="${cls}">${getReviewDefaultAvatarSVG()}</span>`;
  }

  function getReviewAuthorInfo() {
    let baseInfo;
    if (typeof getCheckoutCustomerInfo === 'function') {
      baseInfo = getCheckoutCustomerInfo();
    } else {
      const username = (sessionStorage.getItem('loggedInUser') || 'Reader').trim();
      const firstName = sessionStorage.getItem('loggedInFirstName') || '';
      const lastName = sessionStorage.getItem('loggedInLastName') || '';
      baseInfo = {
        customerId: String(sessionStorage.getItem('loggedInCustomerId') || 'CUST-001').toUpperCase(),
        username: username,
        fullName: `${firstName} ${lastName}`.trim() || username
      };
    }
    const cleanUsername = String(baseInfo.username || 'Reader').replace(/^@+/, '');
    const photo = resolveCommenterAvatar(cleanUsername, baseInfo.customerId, '');
    return {
      ...baseInfo,
      username: cleanUsername,
      photo: photo
    };
  }

  function hasCustomerRentedBook(book, customerId, username) {
    const normCustId = String(customerId || '').trim().toUpperCase();
    const normUser = String(username || '').replace(/^@/, '').trim().toLowerCase();

    if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
      if (userLib.rentals.some((r) => r && matchesBookKey(book, r.bookId))) {
        return true;
      }
    }

    const orders = typeof getOrders === 'function' ? getOrders() : [];
    if (Array.isArray(orders)) {
      const matched = orders.some((o) => {
        if (!o || !matchesBookKey(book, o.bookId)) return false;
        const oCust = String(o.customerId || '').trim().toUpperCase();
        const oUser = String(o.username || '').replace(/^@/, '').trim().toLowerCase();
        return (normCustId && oCust === normCustId) || (normUser && oUser === normUser);
      });
      if (matched) return true;
    }

    return false;
  }

  function getChaptersForBook(book) {
    if (!book) return [];
    if (Array.isArray(book.chapters) && book.chapters.length > 0) {
      return book.chapters.map((ch, idx) => {
        if (typeof ch === 'string') {
          return { number: idx + 1, title: ch };
        }
        return {
          number: ch.number || ch.chapterNumber || idx + 1,
          title: ch.title || ch.name || `Chapter ${idx + 1}`
        };
      });
    }
    return [
      { number: 1, title: 'Chapter 1' },
      { number: 2, title: 'Chapter 2' },
      { number: 3, title: 'Chapter 3' }
    ];
  }

  function isBookActivelyRentedByCustomer(book) {
    if (!book) return false;
    const bookKey = String(book.bookId || book.id || '');
    if (typeof getActiveRentedBooksForUser === 'function' && typeof getCatalog === 'function') {
      const activeBooks = getActiveRentedBooksForUser(getCatalog());
      if (Array.isArray(activeBooks) && activeBooks.some((ab) => matchesBookKey(ab, bookKey))) {
        return true;
      }
    }
    const now = Date.now();
    if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
      return userLib.rentals.some(
        (r) => r && matchesBookKey(book, r.bookId) && (!r.expiresAt || r.expiresAt > now)
      );
    }
    return false;
  }

  window.openBookChaptersOnlyView = function () {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !activeModalBook) return;

    const b = activeModalBook;
    const chapters = getChaptersForBook(b);

    leftPanel.innerHTML = `
      <div class="book-detail-scroll">
        <div class="receipt-top-bar">
          <button type="button" class="receipt-back-btn" onclick="renderBookModalContent()">← Back to Book Details</button>
          <span class="receipt-step-tag">Chapters Only (${chapters.length})</span>
        </div>
        <h2 class="receipt-heading">${escapeReviewHTML(b.title || 'Untitled Book')}</h2>
        <p class="receipt-subtext">Active rental access — chapter list.</p>
        <div class="chapter-reader-box">
          <div class="chapter-reader-header">
            <span class="detail-label">Chapters</span>
            <span class="status-badge ok">Active Rental</span>
          </div>
          <div class="chapter-list">
            ${chapters
              .map(
                (ch) => `
              <div class="chapter-item-card">
                <div>
                  <div class="chapter-item-num">Chapter ${escapeReviewHTML(String(ch.number))}</div>
                  <div class="chapter-item-title">${escapeReviewHTML(String(ch.title))}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    syncBookNavArrowsVisibility();
  };

  function loadAllBookReviewsMap() {
    try {
      const raw = localStorage.getItem(BOOK_REVIEWS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveAllBookReviewsMap(mapObj) {
    try {
      localStorage.setItem(BOOK_REVIEWS_STORAGE_KEY, JSON.stringify(mapObj));
    } catch (e) {}
  }

  window.getReviewsForBook = function (book) {
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(book);
    const list = Array.isArray(map[key]) ? map[key] : [];
    return list
      .filter((r) => r && !r.hidden)
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  };

  window.getBookRatingStats = function (book) {
    const reviews = window.getReviewsForBook(book);
    const count = reviews.length;
    if (count === 0) {
      return { count: 0, average: 0, averageText: '0.0' };
    }
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    const avg = sum / count;
    return {
      count: count,
      average: avg,
      averageText: avg.toFixed(1)
    };
  };

  function isReviewOwnedByCurrentUser(review, currentAuthor) {
    if (!review || !currentAuthor) return false;
    const rUser = String(review.username || '').replace(/^@/, '').trim().toLowerCase();
    const cUser = String(currentAuthor.username || '').replace(/^@/, '').trim().toLowerCase();
    const rId = String(review.customerId || '').trim().toUpperCase();
    const cId = String(currentAuthor.customerId || '').trim().toUpperCase();
    return (rUser && cUser && rUser === cUser) || (rId && cId && rId === cId);
  }

  /* ================= DEDICATED COMMENTS & RATINGS VIEW ================= */
  function updateStarPickerUI(previewValue) {
    const preview = Number(previewValue) || 0;
    const displayVal = preview || selectedReviewRating;
    const buttons = document.querySelectorAll('#book-review-star-picker .review-star-btn');
    buttons.forEach((btn) => {
      const val = parseInt(btn.getAttribute('data-star'), 10);
      btn.classList.toggle('active', val <= selectedReviewRating);
      btn.classList.toggle('hover-preview', preview > 0 && val <= preview);
    });
    const labelEl = document.getElementById('review-rating-label');
    if (labelEl) {
      labelEl.innerText = displayVal > 0 ? RATING_LABELS[displayVal] : 'Select a star rating (1–5)';
    }
  }

  window.previewReviewStar = function (starVal) {
    updateStarPickerUI(starVal);
  };

  window.selectReviewStar = function (starVal) {
    selectedReviewRating = Number(starVal) || 0;
    updateStarPickerUI(0);
    const msgEl = document.getElementById('review-form-msg');
    if (msgEl) {
      msgEl.className = 'review-form-msg';
      msgEl.innerText = '';
    }
  };

  window.openBookReviewsView = function (statusMsg) {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !activeModalBook) return;

    const b = activeModalBook;
    const reviews = window.getReviewsForBook(b);
    const stats = window.getBookRatingStats(b);
    const currentAuthor = getReviewAuthorInfo();
    const isEditing = Boolean(editingReviewId);

    leftPanel.innerHTML = `
      <div class="book-detail-scroll">
        <div class="receipt-top-bar">
          <button type="button" class="receipt-back-btn" onclick="returnFromBookReviews()">← Back to Book Details</button>
          <span class="receipt-step-tag">Comments & Ratings (${stats.count})</span>
        </div>

        <h2 class="receipt-heading">Ratings & Customer Feedback</h2>
        <p class="receipt-subtext">Rate this title and share your review with other readers.</p>

        <div class="reviews-view-summary-box">
          <div class="reviews-summary-left">
            <div class="reviews-big-score">${stats.count > 0 ? stats.averageText : '0.0'}</div>
            <div>
              <div class="reviews-summary-stars">${formatStarsString(stats.average)}</div>
              <div class="reviews-summary-sub">
                ${
                  stats.count > 0
                    ? `Based on ${stats.count} ${stats.count === 1 ? 'review' : 'reviews'}`
                    : 'No ratings yet — be the first!'
                }
              </div>
            </div>
          </div>
          <div class="reviews-book-mini-tag">
            <strong>${escapeReviewHTML(b.title)}</strong>
            <span>by ${escapeReviewHTML(b.author || 'Unknown Author')}</span>
          </div>
        </div>

        <form class="review-form-box" onsubmit="submitBookReview(event)">
          <div class="review-composer-profile">
            ${buildReviewAvatarHTML(currentAuthor.photo, currentAuthor.username, 'sm')}
            <div class="review-composer-meta">
              <span class="review-composer-label">${isEditing ? 'Editing comment as' : 'Commenting as'}</span>
              <span class="review-composer-username">@${escapeReviewHTML(currentAuthor.username)}</span>
            </div>
          </div>

          <div class="review-form-top">
            <div class="review-star-picker" id="book-review-star-picker" onmouseleave="previewReviewStar(0)">
              ${[1, 2, 3, 4, 5]
                .map(
                  (star) => `
                <button type="button"
                  class="review-star-btn ${star <= selectedReviewRating ? 'active' : ''}"
                  data-star="${star}"
                  onmouseenter="previewReviewStar(${star})"
                  onclick="selectReviewStar(${star})"
                  title="${RATING_LABELS[star]}"
                  aria-label="Rate ${star} out of 5">★</button>
              `
                )
                .join('')}
            </div>
            <span class="review-rating-label" id="review-rating-label">
              ${selectedReviewRating > 0 ? RATING_LABELS[selectedReviewRating] : 'Select a star rating (1–5)'}
            </span>
          </div>

          <textarea id="book-review-textarea" class="review-textarea" maxlength="600" placeholder="Share your thoughts about this book..."></textarea>

          <div class="review-form-footer">
            <span id="review-form-msg" class="review-form-msg ${statusMsg ? 'ok' : ''}">${escapeReviewHTML(statusMsg || '')}</span>
            <div class="review-form-actions">
              ${isEditing ? '<button type="button" class="review-cancel-btn" onclick="cancelEditBookReview()">Cancel</button>' : ''}
              <button type="submit" class="review-submit-btn">
                ${isEditing ? 'Update Feedback' : 'Post Feedback'}
              </button>
            </div>
          </div>
        </form>

        <div class="reviews-list-scroll">
          ${
            reviews.length === 0
              ? '<div class="review-empty-state">No customer comments yet. Leave a rating and review above!</div>'
              : reviews
                  .map((r) => {
                    const isOwn = isReviewOwnedByCurrentUser(r, currentAuthor);
                    const cleanUsername = String(r.username || r.fullName || 'Reader').replace(/^@+/, '');
                    const commenterPhoto = resolveCommenterAvatar(cleanUsername, r.customerId, r.photo || '');
                    const safeId = escapeReviewAttr(r.id);
                    return `
                      <div class="review-card">
                        <div class="review-card-top">
                          <div class="review-author-group">
                            ${buildReviewAvatarHTML(commenterPhoto, cleanUsername, '')}
                            <div class="review-author-identity">
                              <span class="review-author-user">@${escapeReviewHTML(cleanUsername)}</span>
                              ${r.verifiedReader ? '<span class="review-verified-pill">Verified Reader</span>' : ''}
                            </div>
                          </div>
                          <div class="review-meta-right">
                            <span class="review-card-stars" title="${r.rating}/5">${formatStarsString(r.rating)}</span>
                            <span class="review-card-date">${formatReviewDate(r.updatedAt || r.createdAt)}${r.edited ? ' (edited)' : ''}</span>
                          </div>
                        </div>
                        <div class="review-card-comment">${escapeReviewHTML(r.comment)}</div>
                        ${
                          isOwn
                            ? `
                          <div class="review-card-actions">
                            <button type="button" class="review-mini-btn" onclick="startEditBookReview('${safeId}')">Edit</button>
                            <button type="button" class="review-mini-btn danger" onclick="deleteBookReview('${safeId}')">Delete</button>
                          </div>
                        `
                            : ''
                        }
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;
    syncBookNavArrowsVisibility();
  };

  window.returnFromBookReviews = function () {
    editingReviewId = null;
    selectedReviewRating = 0;
    window.renderBookModalContent();
  };

  window.startEditBookReview = function (reviewId) {
    if (!activeModalBook) return;
    const reviews = window.getReviewsForBook(activeModalBook);
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return;
    editingReviewId = target.id;
    selectedReviewRating = Number(target.rating) || 5;
    window.openBookReviewsView('');
    const textarea = document.getElementById('book-review-textarea');
    if (textarea) {
      textarea.value = target.comment || '';
      textarea.focus();
    }
    updateStarPickerUI(0);
  };

  window.cancelEditBookReview = function () {
    editingReviewId = null;
    selectedReviewRating = 0;
    window.openBookReviewsView('');
  };

  window.deleteBookReview = function (reviewId) {
    if (!activeModalBook) return;
    if (!confirm('Delete your review for this book?')) return;
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(activeModalBook);
    const currentList = Array.isArray(map[key]) ? map[key] : [];
    map[key] = currentList.filter((r) => r.id !== reviewId);
    saveAllBookReviewsMap(map);
    if (editingReviewId === reviewId) {
      editingReviewId = null;
      selectedReviewRating = 0;
    }
    window.openBookReviewsView('Your feedback has been deleted.');
  };

  window.submitBookReview = function (event) {
    if (event) event.preventDefault();
    if (!activeModalBook) return;

    const textarea = document.getElementById('book-review-textarea');
    const msgEl = document.getElementById('review-form-msg');
    const commentText = (textarea ? textarea.value : '').trim();

    if (selectedReviewRating < 1 || selectedReviewRating > 5) {
      if (msgEl) {
        msgEl.className = 'review-form-msg';
        msgEl.innerText = 'Please select a star rating from 1 to 5.';
      }
      return;
    }

    if (!commentText) {
      if (msgEl) {
        msgEl.className = 'review-form-msg';
        msgEl.innerText = 'Please write a short comment before submitting.';
      }
      if (textarea) textarea.focus();
      return;
    }

    const author = getReviewAuthorInfo();
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(activeModalBook);
    const list = Array.isArray(map[key]) ? map[key] : [];
    const now = Date.now();
    const verified = hasCustomerRentedBook(activeModalBook, author.customerId, author.username);

    let feedbackText = 'Thank you! Your feedback has been posted.';

    if (editingReviewId) {
      const idx = list.findIndex((r) => r.id === editingReviewId);
      if (idx > -1) {
        list[idx] = {
          ...list[idx],
          username: author.username,
          photo: author.photo || list[idx].photo || '',
          rating: selectedReviewRating,
          comment: commentText,
          verifiedReader: verified || list[idx].verifiedReader,
          updatedAt: now,
          edited: true
        };
        feedbackText = 'Your feedback has been updated.';
      }
    } else {
      list.unshift({
        id: `REV-${now}-${Math.floor(Math.random() * 1000)}`,
        bookId: key,
        customerId: author.customerId,
        username: author.username,
        fullName: author.fullName,
        photo: author.photo || '',
        rating: selectedReviewRating,
        comment: commentText,
        verifiedReader: verified,
        createdAt: now,
        updatedAt: now,
        edited: false,
        flagged: false,
        hidden: false
      });
    }

    map[key] = list;
    saveAllBookReviewsMap(map);
    editingReviewId = null;
    selectedReviewRating = 0;
    window.openBookReviewsView(feedbackText);
  };

  /* ================= SECTION-SCOPED ARROW NAVIGATION ================= */
  function extractBookKeyFromCard(card) {
    if (!card) return null;
    const parseFromOnclick = (el) => {
      if (!el) return null;
      const attr = el.getAttribute('onclick') || '';
      const match = attr.match(/(?:openBookDisplay|toggleWishlistCardCheck)\s*\(\s*['"]([^'"]+)['"]/);
      return match && match[1] ? match[1] : null;
    };
    const fromCard = parseFromOnclick(card);
    if (fromCard) return fromCard;
    const fromBtn = parseFromOnclick(card.querySelector('.card-action-btn'));
    if (fromBtn) return fromBtn;
    const titleEl = card.querySelector('.card-title-text');
    if (titleEl) {
      const titleText = titleEl.textContent.trim().toLowerCase();
      const found = getNavigableCatalogBooks().find(
        (b) => String(b.title || '').trim().toLowerCase() === titleText
      );
      if (found) return String(found.bookId || found.id);
    }
    return null;
  }

  if (!window.__harayaSectionCaptureBound) {
    window.__harayaSectionCaptureBound = true;
    document.addEventListener(
      'click',
      (e) => {
        const card = e.target && e.target.closest ? e.target.closest('.book-card-ref') : null;
        if (!card) return;
        const sectionContainer = card.closest('.horizontal-scroll, .books-full-grid');
        if (!sectionContainer) return;
        const cards = Array.from(sectionContainer.querySelectorAll('.book-card-ref'));
        const keys = cards.map(extractBookKeyFromCard).filter(Boolean);
        if (keys.length > 0) {
          pendingSectionBookKeys = keys;
          pendingSectionTimestamp = Date.now();
        }
      },
      true
    );
  }

  function getSectionNavigableBooks() {
    const allowed = getNavigableCatalogBooks();
    if (!Array.isArray(activeSectionBookKeys) || activeSectionBookKeys.length === 0) {
      return allowed;
    }
    const resolved = [];
    const seen = new Set();
    activeSectionBookKeys.forEach((key) => {
      const found = allowed.find((b) => matchesBookKey(b, key));
      if (found) {
        const canon = String(found.bookId || found.id).toUpperCase();
        if (!seen.has(canon)) {
          seen.add(canon);
          resolved.push(found);
        }
      }
    });
    return resolved.length > 0 ? resolved : allowed;
  }

  function resolveBookPublishedYear(book) {
    if (!book) return 'N/A';
    if (book.published) return book.published;
    if (book.publishedYear) return book.publishedYear;
    if (book.year) return book.year;
    if (typeof DEFAULT_SHARED_BOOKS !== 'undefined' && Array.isArray(DEFAULT_SHARED_BOOKS)) {
      const match = DEFAULT_SHARED_BOOKS.find(
        (d) =>
          matchesBookKey(d, book.bookId || book.id) ||
          String(d.title || '').toLowerCase() === String(book.title || '').toLowerCase()
      );
      if (match && match.published) return match.published;
    }
    return 'N/A';
  }

  function syncBookNavArrowsVisibility() {
    const modal = document.getElementById('book-split-modal');
    if (!modal) return;
    const arrows = modal.querySelectorAll('.book-nav-arrow');
    const isShowingBookDetails = Boolean(modal.querySelector('.book-detail-title'));
    const hasMultipleInSection = getSectionNavigableBooks().length > 1;
    const shouldShow = isShowingBookDetails && hasMultipleInSection;
    arrows.forEach((btn) => btn.classList.toggle('hidden', !shouldShow));
  }

  function watchLeftPanelForSubViews() {
    if (bookModalLeftObserver) {
      bookModalLeftObserver.disconnect();
      bookModalLeftObserver = null;
    }
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel) return;
    bookModalLeftObserver = new MutationObserver(() => {
      syncBookNavArrowsVisibility();
    });
    bookModalLeftObserver.observe(leftPanel, { childList: true, subtree: true });
  }

  window.navigateBookDisplay = function (step, event) {
    if (event) event.stopPropagation();
    if (!activeModalBook) return;
    const list = getSectionNavigableBooks();
    if (list.length <= 1) return;
    const currentKey = String(activeModalBook.bookId || activeModalBook.id);
    const currentIdx = list.findIndex((b) => matchesBookKey(b, currentKey));
    const safeIdx = currentIdx === -1 ? 0 : currentIdx;
    const nextIdx = (safeIdx + step + list.length) % list.length;
    activeModalBook = list[nextIdx];
    selectedTierIndex = 0;
    selectedReviewRating = 0;
    editingReviewId = null;
    window.renderBookModalContent();
  };

  if (!window.__harayaBookDisplayKeysBound) {
    window.__harayaBookDisplayKeysBound = true;
    document.addEventListener('keydown', (e) => {
      const modal = document.getElementById('book-split-modal');
      if (!modal || !modal.classList.contains('open')) return;
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;
      if (e.key === 'Escape') {
        window.closeBookDisplay();
        return;
      }
      if (!modal.querySelector('.book-detail-title')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        window.navigateBookDisplay(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        window.navigateBookDisplay(-1);
      }
    });
  }

  /* ================= MODAL OPEN / CLOSE / RENDER ================= */
  window.openBookDisplay = function (bookKey, explicitSectionKeys) {
    window.ensureBookModalDOM();
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const book = catalog.find((b) => matchesBookKey(b, bookKey));
    if (!book || book.available === false) return;
    if (typeof isAllowedForAge === 'function' && !isAllowedForAge(book)) return;

    if (Array.isArray(explicitSectionKeys) && explicitSectionKeys.length > 0) {
      activeSectionBookKeys = [...explicitSectionKeys];
    } else if (
      Array.isArray(pendingSectionBookKeys) &&
      pendingSectionBookKeys.length > 0 &&
      Date.now() - pendingSectionTimestamp < 400 &&
      pendingSectionBookKeys.some((k) => matchesBookKey(book, k))
    ) {
      activeSectionBookKeys = [...pendingSectionBookKeys];
    } else {
      activeSectionBookKeys = null;
    }
    pendingSectionBookKeys = null;

    activeModalBook = book;
    selectedTierIndex = 0;
    selectedReviewRating = 0;
    editingReviewId = null;
    window.renderBookModalContent();
    const modal = document.getElementById('book-split-modal');
    requestAnimationFrame(() => {
      modal.classList.add('open');
    });
  };

  window.closeBookDisplay = function () {
    const modal = document.getElementById('book-split-modal');
    if (modal) modal.classList.remove('open');
    if (bookModalLeftObserver) {
      bookModalLeftObserver.disconnect();
      bookModalLeftObserver = null;
    }
    activeModalBook = null;
    activeSectionBookKeys = null;
    selectedReviewRating = 0;
    editingReviewId = null;
  };

  window.selectRentalTier = function (idx) {
    selectedTierIndex = idx;
    window.renderBookModalContent();
  };

  window.proceedToOrderSummary = function () {
    if (!activeModalBook) return;
    const tiers = window.getBookPricingTiers(activeModalBook);
    const chosenTier = tiers[selectedTierIndex] || tiers[0];
    if (typeof openOrderSummaryView === 'function') {
      openOrderSummaryView(activeModalBook, chosenTier, selectedTierIndex);
    }
  };

  window.renderBookModalContent = function () {
    const modal = document.getElementById('book-split-modal');
    if (!modal || !activeModalBook) return;

    const b = activeModalBook;
    const tiers = window.getBookPricingTiers(b);
    const chosenTier = tiers[selectedTierIndex] || tiers[0];
    const coverSrc = b.cover || FALLBACK_COVER;
    const genreText = b.genre || b.category || 'Uncategorized';
    const publishedText = resolveBookPublishedYear(b);
    const descText = b.desc || 'No description provided for this title.';
    const ageText = b.mature ? '18+ Mature Content (Adults Only)' : 'All Age (General Patronage)';
    const bookKey = String(b.bookId || b.id);

    const sectionBooks = getSectionNavigableBooks();
    const showArrows = sectionBooks.length > 1;

    const ratingStats = window.getBookRatingStats(b);

    const wishlistList =
      typeof userLib !== 'undefined' && Array.isArray(userLib.wishlist) ? userLib.wishlist : [];
    const isWishlisted = wishlistList.some((wId) => matchesBookKey(b, wId));

    const activeBooks =
      typeof getActiveRentedBooksForUser === 'function'
        ? getActiveRentedBooksForUser(getCatalog())
        : [];
    const isAlreadyRented =
      isBookActivelyRentedByCustomer(b) ||
      activeBooks.some((ab) => matchesBookKey(ab, bookKey));
    const rentBtnText = isAlreadyRented
      ? 'Open Chapters'
      : `Rent (${chosenTier.duration} — ₱${chosenTier.price.toFixed(2)})`;
    const primaryActionHandler = isAlreadyRented
      ? 'openBookChaptersOnlyView()'
      : 'proceedToOrderSummary()';

    const safeAuthorArg = String(b.author || '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'");

    modal.innerHTML = `
      <div class="book-split-backdrop" onclick="closeBookDisplay()"></div>
      <button type="button"
        class="book-nav-arrow prev ${showArrows ? '' : 'hidden'}"
        onclick="navigateBookDisplay(-1, event)"
        title="Previous Book in Section (Left Arrow)"
        aria-label="Previous Book">❮</button>
      <button type="button"
        class="book-nav-arrow next ${showArrows ? '' : 'hidden'}"
        onclick="navigateBookDisplay(1, event)"
        title="Next Book in Section (Right Arrow)"
        aria-label="Next Book">❯</button>
      <div class="book-split-dialog">
        <button type="button" class="book-split-close" onclick="closeBookDisplay()" title="Close">×</button>
        <div class="book-split-left">
          <div class="book-detail-scroll">
            <div class="book-detail-top-row">
              <div class="book-detail-meta-pill">${escapeReviewHTML(genreText)}</div>
              <div class="book-detail-rating-group">
                <div class="book-general-rating-display" title="General Book Rating (${ratingStats.averageText} out of 5)">
                  <span class="general-rating-stars">${formatStarsString(ratingStats.average)}</span>
                  <span class="general-rating-value">${ratingStats.averageText}<span class="general-rating-max">/5</span></span>
                </div>
                <button type="button"
                  class="book-reviews-icon-btn"
                  onclick="openBookReviewsView()"
                  title="Open Comments & Ratings"
                  aria-label="Comments and Ratings">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span class="book-reviews-icon-score">★ Rate</span>
                  <span class="book-reviews-icon-count">(${ratingStats.count})</span>
                </button>
              </div>
            </div>

            <h1 class="book-detail-title">${escapeReviewHTML(b.title)}</h1>
            <div class="book-detail-author">
              by <strong style="cursor:pointer; text-decoration:underline;" title="View Author Profile" onclick="if (typeof openReaderAuthorModal === 'function') openReaderAuthorModal('${escapeReviewAttr(safeAuthorArg)}')">${escapeReviewHTML(b.author || 'Unknown Author')}</strong>
            </div>

            <div class="book-detail-grid">
              <div class="book-detail-row">
                <span class="detail-label">Genre</span>
                <span class="detail-val">${escapeReviewHTML(genreText)}</span>
              </div>
              <div class="book-detail-row">
                <span class="detail-label">Published Year</span>
                <span class="detail-val">${escapeReviewHTML(publishedText)}</span>
              </div>
              <div class="book-detail-row">
                <span class="detail-label">Target Audience</span>
                <span class="detail-val ${b.mature ? 'age-mature' : 'age-safe'}">${ageText}</span>
              </div>
            </div>

            <div class="book-detail-desc-box">
              <div class="detail-label" style="margin-bottom: 6px;">Description</div>
              <p class="book-detail-desc">${escapeReviewHTML(descText)}</p>
            </div>

            <div class="book-rental-box">
              <div class="detail-label" style="margin-bottom: 10px;">Select Rental Duration & Price</div>
              <div class="rental-tier-grid">
                ${tiers
                  .map(
                    (t, idx) => `
                  <button type="button" class="rental-tier-btn ${idx === selectedTierIndex ? 'active' : ''}"
                    onclick="selectRentalTier(${idx})">
                    <span class="tier-days">${escapeReviewHTML(t.duration)}</span>
                    <span class="tier-price">₱${Number(t.price).toFixed(2)}</span>
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div id="book-action-feedback" class="book-action-feedback"></div>

            <div class="book-action-row">
              <button type="button" class="form-btn rent-confirm-btn"
                onclick="${primaryActionHandler}">
                ${rentBtnText}
              </button>
              <button type="button" class="form-btn secondary wishlist-toggle-btn ${isWishlisted ? 'active' : ''}"
                onclick="handleToggleWishlist()">
                ${isWishlisted ? 'In Wishlist ✓' : '+ Add to Wishlist'}
              </button>
            </div>
          </div>
        </div>
        <div class="book-split-right">
          <div class="zoomed-cover-wrapper">
            <img src="${escapeReviewAttr(coverSrc)}" alt="${escapeReviewAttr(b.title)}" class="zoomed-cover-img"
              onerror="this.src='${FALLBACK_COVER}'">
          </div>
        </div>
      </div>
    `;

    watchLeftPanelForSubViews();
    syncBookNavArrowsVisibility();
  };

  function saveUserLibraryState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}
  }

  window.handleToggleWishlist = function () {
    if (!activeModalBook) return;
    const b = activeModalBook;
    const bookKey = b.bookId || b.id;
    if (!Array.isArray(userLib.wishlist)) userLib.wishlist = [];
    const existingIdx = userLib.wishlist.findIndex((wId) => matchesBookKey(b, wId));
    let msg = '';
    if (existingIdx > -1) {
      userLib.wishlist.splice(existingIdx, 1);
      msg = `Removed "${b.title}" from your Wishlist.`;
    } else {
      userLib.wishlist.push(bookKey);
      msg = `Added "${b.title}" to your Wishlist!`;
    }
    saveUserLibraryState();
    window.renderBookModalContent();
    const fb = document.getElementById('book-action-feedback');
    if (fb) {
      fb.style.color = 'var(--text-cream)';
      fb.innerText = msg;
    }
    if (typeof renderApp === 'function') renderApp();
  };
})();