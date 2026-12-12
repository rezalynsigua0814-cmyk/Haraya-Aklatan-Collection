// backend/feedback.js
// Displays customer ratings and comments per book in the Backend Manager,
// with 5★–1★ breakdown per book and Flag and Remove/Restore moderation controls.
// All reviews are permanently preserved in storage even when removed from customer view.
(function () {
  let feedbackSearchQuery = '';
  let selectedFeedbackBookFilter = 'ALL';
  let selectedStarFilter = 'ALL';
  let selectedModerationFilter = 'ALL'; // 'ALL' | 'FLAGGED' | 'REMOVED'

  const BOOK_REVIEWS_STORAGE_KEY = 'haraya_book_reviews_v1';
  const FALLBACK_COVER =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="170" viewBox="0 0 120 170"><rect width="120" height="170" fill="#231914"/><rect x="8" y="8" width="104" height="154" rx="4" fill="none" stroke="#8c6239" stroke-width="2"/><text x="60" y="88" text-anchor="middle" fill="#d4b898" font-family="sans-serif" font-size="12" font-weight="700">HARAYA</text></svg>'
    );

  function isFeedbackWiped() {
    try {
      return (
        localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
        Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
      );
    } catch (e) {
      return false;
    }
  }

  (function injectBackendFeedbackStyles() {
    if (document.getElementById('backend-feedback-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-feedback-styles';
    style.textContent = `
      .fb-summary-pills {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .fb-pill {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        white-space: nowrap;
        background: rgba(34, 26, 20, 0.95);
        border: 1px solid var(--border-brown);
        color: var(--text-cream);
      }
      .fb-pill.stars {
        color: #e6b46b;
        border-color: rgba(230, 180, 107, 0.55);
      }
      .fb-filter-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .fb-filter-bar .dev-search-box {
        flex: 1;
        min-width: 240px;
        margin-bottom: 0;
      }
      .fb-breakdown-box {
        background: rgba(20, 16, 13, 0.94);
        border: 1px solid rgba(140, 98, 57, 0.5);
        border-radius: 9px;
        padding: 12px 16px;
        margin-bottom: 16px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px 14px;
      }
      .fb-bd-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .fb-bd-head {
        display: flex;
        justify-content: space-between;
        font-size: 0.74rem;
        font-weight: 700;
        color: var(--text-cream);
      }
      .fb-bd-track {
        height: 6px;
        border-radius: 999px;
        background: rgba(38, 29, 23, 0.95);
        overflow: hidden;
      }
      .fb-bd-fill {
        height: 100%;
        background: #e6b46b;
      }
      .fb-book-cell {
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .fb-book-thumb {
        width: 36px;
        height: 50px;
        object-fit: cover;
        border-radius: 4px;
        border: 1px solid var(--border-brown);
        flex-shrink: 0;
      }
      .fb-star-text {
        color: #e6b46b;
        font-size: 0.86rem;
        letter-spacing: 1px;
        white-space: nowrap;
      }
      .fb-score-sub {
        font-size: 0.74rem;
        color: var(--text-muted);
        margin-top: 2px;
        font-weight: 600;
      }
      .fb-comment-text {
        font-size: 0.82rem;
        color: var(--text-cream);
        line-height: 1.5;
        white-space: pre-wrap;
        word-break: break-word;
        max-width: 360px;
      }
      .fb-reviewer-user {
        font-family: monospace;
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--text-cream);
      }
      .fb-reviewer-id {
        font-family: monospace;
        font-size: 0.72rem;
        color: var(--text-muted);
        margin-top: 2px;
      }
      .dev-table tr.fb-row-removed td {
        opacity: 0.68;
        background: rgba(54, 20, 20, 0.14);
      }
      .tbl-btn.flagged-btn {
        background: rgba(217, 130, 43, 0.22);
        border-color: #d9822b;
        color: #f3b169;
      }
    `;
    document.head.appendChild(style);
  })();

  function fallbackEscHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function fallbackEscAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function fallbackFormatDateTime(ts) {
    if (!ts) return 'N/A';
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

  function formatStars(val) {
    const r = Math.max(0, Math.min(5, Math.round(Number(val) || 0)));
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }

  function normalizeBookCode(rawKey) {
    const str = String(rawKey || '').trim().toUpperCase();
    if (!str) return 'BK-001';
    if (str.startsWith('BK-')) {
      const digits = str.replace(/\D/g, '').replace(/^0+/, '') || '1';
      return `BK-${digits.padStart(3, '0')}`;
    }
    const digits = str.replace(/\D/g, '') || '1';
    return `BK-${digits.padStart(3, '0')}`;
  }

  function loadReviewsMap() {
    if (isFeedbackWiped()) return {};
    if (typeof window.getReviews === 'function') {
      const fromHelper = window.getReviews();
      if (fromHelper && typeof fromHelper === 'object' && !Array.isArray(fromHelper)) {
        return fromHelper;
      }
    }
    try {
      const raw = localStorage.getItem(BOOK_REVIEWS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveReviewsMap(mapObj) {
    const cleanMap =
      mapObj && typeof mapObj === 'object' && !Array.isArray(mapObj) ? mapObj : {};
    if (Object.keys(cleanMap).length > 0) {
      try {
        localStorage.removeItem('haraya_wiped_non_catalog_at');
        localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
      } catch (e) {}
    }
    try {
      localStorage.setItem(BOOK_REVIEWS_STORAGE_KEY, JSON.stringify(cleanMap));
    } catch (e) {}
    if (typeof window.saveReviews === 'function') {
      Promise.resolve(window.saveReviews(cleanMap)).catch(() => {});
    } else {
      const apiBase = window.HARAYA_API_BASE || '';
      fetch(`${apiBase}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanMap)
      }).catch(() => {});
    }
  }

  function mutateSingleReview(bookId, reviewId, mutatorFn) {
    const map = loadReviewsMap();
    const canon = normalizeBookCode(bookId);
    const targetKey = Object.keys(map).find((k) => normalizeBookCode(k) === canon) || canon;
    const list = Array.isArray(map[targetKey]) ? map[targetKey] : [];
    const now = typeof window.getRealNowMs === 'function' ? window.getRealNowMs() : Date.now();
    map[targetKey] = list.map((rev) =>
      rev && String(rev.id) === String(reviewId)
        ? { ...mutatorFn({ ...rev }), updatedAt: now, moderatedAt: now }
        : rev
    );
    saveReviewsMap(map);
    window.renderFeedbackSection();
  }

  window.toggleFlagCustomerReview = function (bookId, reviewId) {
    mutateSingleReview(bookId, reviewId, (rev) => ({
      ...rev,
      flagged: !Boolean(rev.flagged)
    }));
  };

  window.toggleRemoveCustomerReviewByDev = function (bookId, reviewId) {
    mutateSingleReview(bookId, reviewId, (rev) => {
      const nextRemoved = !Boolean(rev.removedByDev);
      return {
        ...rev,
        removedByDev: nextRemoved,
        removedAt: nextRemoved ? Date.now() : rev.removedAt
      };
    });
  };

  window.getAllCustomerBookFeedback = function () {
    if (isFeedbackWiped()) return [];

    const books = typeof getAllBackendBooks === 'function' ? getAllBackendBooks() : [];
    const bookLookup = new Map();
    books.forEach((b, idx) => {
      if (!b) return;
      const code = normalizeBookCode(b.bookId || b.id || idx + 1);
      const info = {
        bookId: code,
        title: b.title || `Book (${code})`,
        author: b.author || 'Unknown Author',
        cover: b.cover || FALLBACK_COVER
      };
      bookLookup.set(code, info);
      if (b.bookId) bookLookup.set(String(b.bookId).trim().toUpperCase(), info);
      if (b.id !== undefined) bookLookup.set(String(b.id).trim().toUpperCase(), info);
    });

    const reviewsMap = loadReviewsMap();
    const perBookRatings = new Map();
    const rawEntries = [];

    Object.entries(reviewsMap).forEach(([rawBookKey, list]) => {
      if (!Array.isArray(list)) return;
      const canonCode = normalizeBookCode(rawBookKey);
      const bookInfo =
        bookLookup.get(canonCode) ||
        bookLookup.get(String(rawBookKey).trim().toUpperCase()) || {
          bookId: canonCode,
          title: `Book (${canonCode})`,
          author: 'Unknown Author',
          cover: FALLBACK_COVER
        };

      if (!perBookRatings.has(bookInfo.bookId)) {
        perBookRatings.set(bookInfo.bookId, { sum: 0, count: 0 });
      }
      const agg = perBookRatings.get(bookInfo.bookId);

      list.forEach((rev, i) => {
        if (!rev) return;
        const ratingNum = Math.max(1, Math.min(5, Number(rev.rating) || 0));
        const isRemovedFromCustomer = Boolean(
          rev.hidden || rev.removedByDev || rev.deletedByCustomer
        );
        if (!isRemovedFromCustomer) {
          agg.sum += ratingNum;
          agg.count += 1;
        }
        rawEntries.push({
          id: rev.id || `${bookInfo.bookId}-REV-${i}`,
          bookId: bookInfo.bookId,
          bookTitle: bookInfo.title,
          bookAuthor: bookInfo.author,
          bookCover: bookInfo.cover,
          username: String(rev.username || rev.fullName || 'Reader').replace(/^@+/, ''),
          customerId: String(rev.customerId || 'N/A').toUpperCase(),
          rating: ratingNum,
          comment: String(rev.comment || '').trim(),
          verifiedReader: Boolean(rev.verifiedReader),
          edited: Boolean(rev.edited),
          flagged: Boolean(rev.flagged),
          removedByDev: Boolean(rev.removedByDev),
          deletedByCustomer: Boolean(rev.deletedByCustomer),
          isRemovedFromCustomer,
          timestamp: rev.updatedAt || rev.createdAt || 0
        });
      });
    });

    return rawEntries
      .map((entry) => {
        const stats = perBookRatings.get(entry.bookId) || { sum: entry.rating, count: 1 };
        const avg = stats.count > 0 ? stats.sum / stats.count : 0;
        return {
          ...entry,
          bookAvgRating: avg,
          bookAvgText: avg.toFixed(1),
          bookReviewCount: stats.count
        };
      })
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  };

  window.setBackendFeedbackBookFilter = function (bookId) {
    selectedFeedbackBookFilter = bookId || 'ALL';
    window.renderFeedbackSection();
  };

  window.setBackendFeedbackStarFilter = function (starVal) {
    selectedStarFilter = starVal || 'ALL';
    window.renderFeedbackSection();
  };

  window.setBackendFeedbackModerationFilter = function (modVal) {
    selectedModerationFilter = modVal || 'ALL';
    window.renderFeedbackSection();
  };

  window.resetBackendFeedbackFilters = function () {
    feedbackSearchQuery = '';
    selectedFeedbackBookFilter = 'ALL';
    selectedStarFilter = 'ALL';
    selectedModerationFilter = 'ALL';
    window.renderFeedbackSection();
  };

  window.renderFeedbackSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;
    const common = window.DEV_COMMON || {};
    const escHTML = typeof common.escHTML === 'function' ? common.escHTML : fallbackEscHTML;
    const escAttr = typeof common.escAttr === 'function' ? common.escAttr : fallbackEscAttr;
    const formatDateTime =
      typeof common.formatDateTime === 'function' ? common.formatDateTime : fallbackFormatDateTime;

    const allFeedback = window.getAllCustomerBookFeedback();
    const visibleReviews = allFeedback.filter((r) => !r.isRemovedFromCustomer);
    const totalReviews = allFeedback.length;
    const flaggedCount = allFeedback.filter((r) => r.flagged).length;
    const removedCount = allFeedback.filter((r) => r.isRemovedFromCustomer).length;

    const overallAvg =
      visibleReviews.length > 0
        ? (visibleReviews.reduce((sum, item) => sum + item.rating, 0) / visibleReviews.length).toFixed(1)
        : '0.0';

    const bookOptionsMap = new Map();
    allFeedback.forEach((item) => {
      if (!bookOptionsMap.has(item.bookId)) {
        bookOptionsMap.set(item.bookId, item.bookTitle);
      }
    });
    const bookOptions = Array.from(bookOptionsMap.entries()).sort((a, b) => a[1].localeCompare(b[1]));

    const breakdownPool =
      selectedFeedbackBookFilter === 'ALL'
        ? allFeedback
        : allFeedback.filter((item) => item.bookId === selectedFeedbackBookFilter);
    const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    breakdownPool.forEach((item) => {
      starCounts[item.rating] = (starCounts[item.rating] || 0) + 1;
    });
    const breakdownTotal = Math.max(1, breakdownPool.length);

    const q = feedbackSearchQuery.trim().toLowerCase();
    const filtered = allFeedback.filter((item) => {
      if (selectedFeedbackBookFilter !== 'ALL' && item.bookId !== selectedFeedbackBookFilter) {
        return false;
      }
      if (selectedStarFilter !== 'ALL' && String(item.rating) !== String(selectedStarFilter)) {
        return false;
      }
      if (selectedModerationFilter === 'FLAGGED' && !item.flagged) return false;
      if (selectedModerationFilter === 'REMOVED' && !item.isRemovedFromCustomer) return false;
      if (!q) return true;
      return (
        item.bookId.toLowerCase().includes(q) ||
        item.bookTitle.toLowerCase().includes(q) ||
        item.bookAuthor.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.customerId.toLowerCase().includes(q) ||
        item.comment.toLowerCase().includes(q)
      );
    });

    const hasActiveFilters = Boolean(
      q ||
        selectedFeedbackBookFilter !== 'ALL' ||
        selectedStarFilter !== 'ALL' ||
        selectedModerationFilter !== 'ALL'
    );

    view.innerHTML = `
      <div class="dev-panel">
        <div class="fb-filter-bar">
          <div class="dev-search-box">
            <input type="text" id="dev-feedback-search" class="dev-search-input"
              placeholder="Search by Book ID, Book Title, Customer Username, Customer ID, or Comment..."
              value="${escAttr(feedbackSearchQuery)}">
            <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
          </div>
          <select class="dev-select" onchange="setBackendFeedbackBookFilter(this.value)" title="Filter by Book">
            <option value="ALL" ${selectedFeedbackBookFilter === 'ALL' ? 'selected' : ''}>All Books (${bookOptions.length})</option>
            ${bookOptions
              .map(
                ([bId, bTitle]) =>
                  `<option value="${escAttr(bId)}" ${selectedFeedbackBookFilter === bId ? 'selected' : ''}>${escHTML(bId)} — ${escHTML(bTitle)}</option>`
              )
              .join('')}
          </select>
          <select class="dev-select" onchange="setBackendFeedbackStarFilter(this.value)" title="Filter by Star Rating">
            <option value="ALL" ${selectedStarFilter === 'ALL' ? 'selected' : ''}>All Ratings</option>
            <option value="5" ${selectedStarFilter === '5' ? 'selected' : ''}>5 Stars</option>
            <option value="4" ${selectedStarFilter === '4' ? 'selected' : ''}>4 Stars</option>
            <option value="3" ${selectedStarFilter === '3' ? 'selected' : ''}>3 Stars</option>
            <option value="2" ${selectedStarFilter === '2' ? 'selected' : ''}>2 Stars</option>
            <option value="1" ${selectedStarFilter === '1' ? 'selected' : ''}>1 Star</option>
          </select>
          <select class="dev-select" onchange="setBackendFeedbackModerationFilter(this.value)" title="Filter by Moderation Status">
            <option value="ALL" ${selectedModerationFilter === 'ALL' ? 'selected' : ''}>All Stored Reviews (${totalReviews})</option>
            <option value="FLAGGED" ${selectedModerationFilter === 'FLAGGED' ? 'selected' : ''}>Flagged (${flaggedCount})</option>
            <option value="REMOVED" ${selectedModerationFilter === 'REMOVED' ? 'selected' : ''}>Removed from Customer (${removedCount})</option>
          </select>
          ${
            hasActiveFilters
              ? `<button type="button" class="dev-btn" onclick="resetBackendFeedbackFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
              : ''
          }
        </div>

        <div class="dev-toolbar">
          <div class="dev-panel-title">Book Feedback Archive & Moderation</div>
          <div class="fb-summary-pills">
            <span class="fb-pill">Stored Total: ${totalReviews}</span>
            <span class="fb-pill stars">Customer Avg: ${overallAvg}/5.0</span>
            <span class="fb-pill">Flagged: ${flaggedCount}</span>
            <span class="fb-pill">Removed from Customer: ${removedCount}</span>
          </div>
        </div>

        <div class="fb-breakdown-box">
          ${[5, 4, 3, 2, 1]
            .map((star) => {
              const cnt = starCounts[star] || 0;
              const pct = breakdownPool.length > 0 ? Math.round((cnt / breakdownTotal) * 100) : 0;
              return `
                <div class="fb-bd-item">
                  <div class="fb-bd-head">
                    <span style="color:#e6b46b;">${star}★</span>
                    <span>${cnt} (${pct}%)</span>
                  </div>
                  <div class="fb-bd-track">
                    <div class="fb-bd-fill" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="dev-table-wrap">
          <table class="dev-table">
            <thead>
              <tr>
                <th>Book</th>
                <th>Customer</th>
                <th>Rating</th>
                <th>Feedback / Comment</th>
                <th>Date</th>
                <th>Moderation</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `<tr><td colspan="6" style="text-align:center; padding:30px; color:var(--text-muted);">
                      ${
                        hasActiveFilters
                          ? 'No book feedback matched your active filter. <button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetBackendFeedbackFilters()">Reset Filters</button>'
                          : 'No customer book feedback submitted yet.'
                      }
                    </td></tr>`
                  : filtered
                      .map((item) => {
                        const safeBookAttr = escAttr(item.bookId);
                        const safeRevAttr = escAttr(item.id);
                        return `
                          <tr class="${item.isRemovedFromCustomer ? 'fb-row-removed' : ''}">
                            <td>
                              <div class="fb-book-cell">
                                <img src="${escAttr(item.bookCover || FALLBACK_COVER)}"
                                  alt="${escAttr(item.bookTitle)}"
                                  class="fb-book-thumb"
                                  onerror="this.src='${FALLBACK_COVER}'">
                                <div>
                                  <div style="font-weight:700; color:var(--text-cream);">${escHTML(item.bookTitle)}</div>
                                  <div style="font-family:monospace; font-size:0.72rem; color:var(--text-muted); margin-top:2px;">
                                    ${escHTML(item.bookId)} • Avg ${escHTML(item.bookAvgText)}/5 (${item.bookReviewCount})
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div class="fb-reviewer-user">@${escHTML(item.username)}</div>
                              <div class="fb-reviewer-id">
                                ${escHTML(item.customerId)}${item.verifiedReader ? ' • Verified Reader' : ''}
                              </div>
                            </td>
                            <td style="white-space:nowrap;">
                              <div class="fb-star-text">${formatStars(item.rating)}</div>
                              <div class="fb-score-sub">${item.rating}/5 Stars</div>
                            </td>
                            <td>
                              <div class="fb-comment-text">${escHTML(item.comment)}</div>
                              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:5px;">
                                ${item.flagged ? '<span class="status-badge neutral" style="border-color:#d9822b; color:#f3b169;">Flagged</span>' : ''}
                                ${item.removedByDev ? '<span class="status-badge err">Removed by Dev (Archived)</span>' : ''}
                                ${item.deletedByCustomer ? '<span class="status-badge err">Deleted by Customer (Archived)</span>' : ''}
                              </div>
                            </td>
                            <td style="white-space:nowrap;">
                              ${formatDateTime(item.timestamp)}${item.edited ? '<div class="fb-score-sub">(edited)</div>' : ''}
                            </td>
                            <td style="white-space:nowrap;">
                              <div class="table-action-group">
                                <button type="button" class="tbl-btn ${item.flagged ? 'flagged-btn' : ''}"
                                  onclick="toggleFlagCustomerReview('${safeBookAttr}', '${safeRevAttr}')">
                                  ${item.flagged ? 'Unflag' : 'Flag'}
                                </button>
                                <button type="button" class="tbl-btn ${item.removedByDev ? '' : 'danger'}"
                                  onclick="toggleRemoveCustomerReviewByDev('${safeBookAttr}', '${safeRevAttr}')">
                                  ${item.removedByDev ? 'Restore' : 'Remove'}
                                </button>
                              </div>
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

    const inp = document.getElementById('dev-feedback-search');
    if (inp) {
      inp.addEventListener('input', (e) => {
        feedbackSearchQuery = e.target.value;
        window.renderFeedbackSection();
        const el = document.getElementById('dev-feedback-search');
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }
  };

  window.addEventListener('harayaDataSynced', () => {
    const view = document.getElementById('dev-main-view');
    const activeInp = document.activeElement;
    const isTyping = activeInp && activeInp.id === 'dev-feedback-search';
    const modal = document.getElementById('dev-modal');
    const isModalOpen = modal && modal.classList.contains('open');
    if (
      view &&
      !isTyping &&
      !isModalOpen &&
      typeof window.activeDevTab !== 'undefined' &&
      window.activeDevTab === 'feedback'
    ) {
      window.renderFeedbackSection();
    }
  });
})();
