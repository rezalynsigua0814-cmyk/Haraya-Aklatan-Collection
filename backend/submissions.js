// backend/submissions.js
// Book Upload Section structured into 2 distinct systems:
// 1. Developer Direct Upload (+ Add New Book — with inline + Category inside the modal)
// 2. Customer Book Upload Requests (Developer Review Queue with APPROVED / REJECTED actions,
//    customer deletion of Approved books -> DELETED status + logical book deletion, & notifications)
(function () {
  let submissionSearchQuery = '';
  let submissionStatusFilter = 'ALL';

  const FALLBACK_COVER =
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

  const DEFAULT_TIERS = [
    { duration: '7 Days', days: 7, price: 85 },
    { duration: '15 Days', days: 15, price: 150 },
    { duration: '30 Days', days: 30, price: 250 },
    { duration: '60 Days', days: 60, price: 450 },
    { duration: '90 Days', days: 90, price: 600 }
  ];

  function isSubmissionsWiped() {
    try {
      return (
        localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
        Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
      );
    } catch (e) {
      return false;
    }
  }

  (function injectBookUploadSectionStyles() {
    if (document.getElementById('backend-book-upload-dual-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-book-upload-dual-styles';
    style.textContent = `
      .upload-systems-stack {
        display: flex;
        flex-direction: column;
        gap: 18px;
        width: 100%;
      }

      .upload-system-panel {
        width: 100%;
        background: rgba(13, 11, 10, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 12px;
        padding: 20px 24px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.85);
      }

      .upload-system-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 14px;
      }

      .upload-system-header.with-divider {
        padding-bottom: 14px;
        margin-bottom: 16px;
        border-bottom: 1px solid rgba(140, 98, 57, 0.35);
      }

      .upload-system-title-wrap {
        display: flex;
        flex-direction: column;
        gap: 5px;
        flex: 1;
        min-width: 240px;
      }

      .upload-system-title-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .upload-system-tag {
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.8px;
        text-transform: uppercase;
        padding: 3px 9px;
        border-radius: 4px;
        background: var(--btn-brown);
        border: 1px solid var(--border-brown);
        color: var(--text-cream);
        white-space: nowrap;
      }

      .upload-system-desc {
        font-size: 0.8rem;
        color: var(--text-muted);
        line-height: 1.45;
      }

      .upload-direct-controls {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .sub-summary-pills {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .sub-count-pill {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 999px;
        white-space: nowrap;
      }

      .sub-count-pill.pending {
        background: rgba(217, 130, 43, 0.16);
        border: 1px solid #d9822b;
        color: #f3b169;
      }

      .sub-count-pill.approved {
        background: rgba(75, 181, 67, 0.15);
        border: 1px solid var(--status-ok);
        color: #7ee276;
      }

      .sub-count-pill.rejected {
        background: rgba(217, 83, 79, 0.16);
        border: 1px solid var(--status-err);
        color: #ff9c99;
      }

      .upload-policy-strip {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px 16px;
        background: rgba(24, 19, 15, 0.92);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-left: 3px solid var(--border-brown);
        border-radius: 7px;
        padding: 10px 14px;
        margin-bottom: 16px;
        font-size: 0.77rem;
        color: var(--text-muted);
      }

      .upload-policy-strip strong {
        color: var(--text-cream);
      }

      .sub-queue-toolbar {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 16px;
        width: 100%;
      }

      .sub-queue-toolbar .dev-search-box {
        flex: 1;
        min-width: 240px;
        margin-bottom: 0;
      }

      .tbl-btn.approve-btn {
        background: rgba(24, 46, 22, 0.92);
        border-color: var(--status-ok);
        color: #7ee276;
      }

      .tbl-btn.approve-btn:hover {
        background: var(--status-ok);
        color: #111;
      }

      .sub-modal-terms-box {
        background: rgba(28, 22, 17, 0.95);
        border: 1px solid rgba(75, 181, 67, 0.45);
        border-left: 3px solid var(--status-ok);
        border-radius: 8px;
        padding: 11px 14px;
        margin-bottom: 14px;
        font-size: 0.8rem;
        color: #d9d1c5;
        line-height: 1.5;
      }

      .sub-modal-terms-title {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #7ee276;
        margin-bottom: 4px;
      }
    `;
    document.head.appendChild(style);
  })();

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeAttr(str) {
    const AMP = String.fromCharCode(38);
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, AMP + 'amp;')
      .replace(/"/g, AMP + 'quot;')
      .replace(/'/g, AMP + '#39;')
      .replace(/</g, AMP + 'lt;')
      .replace(/>/g, AMP + 'gt;');
  }

  function splitSubmissionAuthors(rawAuthor) {
    if (Array.isArray(rawAuthor)) {
      return rawAuthor.map((a) => String(a || '').trim()).filter(Boolean);
    }
    return String(rawAuthor || '')
      .split(/\s*,\s*|\s*&\s*|\s+and\s+/i)
      .map((a) => a.trim())
      .filter(Boolean);
  }

  function formatTimestamp(ts) {
    if (!ts) return 'N/A';
    if (typeof window.formatLocalDateTime === 'function') {
      return window.formatLocalDateTime(ts);
    }
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function showSubmissionNotice(message, isError = false) {
    const existing = document.getElementById('dev-upload-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'dev-upload-toast';
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 4000;
      background: ${isError ? 'rgba(54, 20, 20, 0.96)' : 'rgba(24, 46, 22, 0.96)'};
      border: 1.5px solid ${isError ? '#d9534f' : '#4bb543'};
      color: #f5f2eb;
      padding: 12px 18px;
      border-radius: 8px;
      font-family: 'Montserrat', sans-serif;
      font-size: 0.85rem;
      font-weight: 700;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.85);
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      if (toast && toast.parentNode) toast.remove();
    }, 4000);
  }

  function resolveSubmissionTiers(pricing) {
    if (typeof window.normalizeBookPricingTiers === 'function') {
      return window.normalizeBookPricingTiers(pricing);
    }
    if (Array.isArray(pricing) && pricing.length > 0) {
      return pricing;
    }
    return DEFAULT_TIERS.map((t) => ({ ...t }));
  }

  function resolveSubmissionGenres(sub) {
    const raw = [];
    if (Array.isArray(sub && sub.genres)) raw.push(...sub.genres);
    if (Array.isArray(sub && sub.genre)) raw.push(...sub.genre);
    if (typeof (sub && sub.genre) === 'string') {
      raw.push(...sub.genre.split(',').map((s) => s.trim()));
    }
    if (typeof (sub && sub.category) === 'string') {
      raw.push(...sub.category.split(',').map((s) => s.trim()));
    }
    const cleaned = Array.from(
      new Set(raw.map((g) => String(g || '').trim()).filter(Boolean))
    );
    return cleaned.length > 0 ? cleaned : ['Classic'];
  }

  function parseSubmissionBookNumber(book, fallbackIdx = 0) {
    if (!book) return fallbackIdx + 1;
    const m = String(book.bookId || '').match(/(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > 0) return n;
    }
    const idNum = parseInt(String(book.id || ''), 10);
    if (!isNaN(idNum) && idNum > 0) return idNum;
    return fallbackIdx + 1;
  }

  function deduplicateCatalogByBookId(booksArray) {
    const map = new Map();
    (Array.isArray(booksArray) ? booksArray : []).forEach((b, idx) => {
      if (!b || typeof b !== 'object') return;
      const num = parseSubmissionBookNumber(b, idx);
      const cleanId = `BK-${String(num).padStart(3, '0')}`;
      const prev = map.get(cleanId);
      const merged = Object.assign({}, prev || {}, b, { id: num, bookId: cleanId });
      if (merged.logicallyDeleted === true) {
        merged.available = false;
      }
      map.set(cleanId, merged);
    });
    const sorted = Array.from(map.values()).sort(
      (a, b) => parseSubmissionBookNumber(a) - parseSubmissionBookNumber(b)
    );
    return sorted.map((b, idx) => ({
      ...b,
      id: idx + 1,
      bookId: `BK-${String(idx + 1).padStart(3, '0')}`
    }));
  }

  function notifyCustomerAboutSubmission(submission, title, message, eventSuffix) {
    const rawUser = String(submission.submittedByUsername || '').trim();
    const cleanUser = rawUser.replace(/^@+/, '').trim().toLowerCase();
    const cleanCid = String(submission.submittedByCustomerId || '').trim().toUpperCase();
    if (!cleanUser && !cleanCid) return;

    const targetKeys = Array.from(
      new Set([
        cleanUser ? `haraya_notifs_v2_${cleanUser}` : '',
        rawUser ? `haraya_notifs_v2_${rawUser.toLowerCase()}` : '',
        cleanCid ? `haraya_notifs_v2_${cleanCid}` : ''
      ])
    ).filter(Boolean);

    const now = typeof window.getRealNowMs === 'function' ? window.getRealNowMs() : Date.now();
    const evtId = `SUB_${eventSuffix || 'REVIEW'}_${submission.submissionId}_${now}`;
    const notifItem = {
      id: `NTF-${now}-${Math.floor(Math.random() * 1000)}`,
      eventId: evtId,
      type: 'submission_review',
      title: title,
      message: message,
      timestamp: now,
      createdAt: now,
      read: false,
      recipientUsername: cleanUser || undefined,
      recipientCustomerId: cleanCid || undefined
    };

    targetKeys.forEach((notifKey) => {
      try {
        const existing = JSON.parse(localStorage.getItem(notifKey) || '[]');
        const list = Array.isArray(existing) ? existing : [];
        list.unshift(notifItem);
        localStorage.setItem(notifKey, JSON.stringify(list));
      } catch (e) {}
    });

    if (typeof window.pushServerNotification === 'function') {
      Promise.resolve(window.pushServerNotification(notifItem)).catch(() => {});
    } else {
      const apiBase = window.HARAYA_API_BASE || '';
      fetch(`${apiBase}/api/notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notifItem)
      }).catch(() => {});
    }
  }

  // Safely upserts a single book via /api/books/upsert so existing server books are never overwritten
  async function upsertSingleCatalogBookSafe(bookRecord, localBooksFallback = []) {
    let serverResult = { ok: false, error: 'Server unavailable' };

    if (typeof window.saveSingleBookToServer === 'function') {
      serverResult = await window.saveSingleBookToServer(bookRecord);
    } else {
      try {
        const apiBase = window.HARAYA_API_BASE || '';
        const res = await fetch(`${apiBase}/api/books/upsert`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bookRecord)
        });
        const data = await res.json().catch(() => ({}));
        serverResult = { ok: res.ok, book: data.book, error: res.ok ? '' : `HTTP ${res.status}` };
      } catch (e) {
        serverResult = { ok: false, error: e.message || 'Network error' };
      }
    }

    if (serverResult.ok && typeof window.syncDatabaseFromServer === 'function') {
      await window.syncDatabaseFromServer();
      return {
        ok: true,
        book: serverResult.book || bookRecord,
        books:
          typeof window.getAllBackendBooks === 'function'
            ? window.getAllBackendBooks()
            : localBooksFallback
      };
    }

    const cleanList = deduplicateCatalogByBookId(localBooksFallback).map((b) =>
      typeof window.stripBookHeavyTextForCache === 'function'
        ? window.stripBookHeavyTextForCache(b)
        : b
    );
    window._HARAYA_MEMORY_CATALOG = cleanList;
    try {
      localStorage.removeItem('haraya_books');
      localStorage.setItem('haraya_catalog_data', JSON.stringify(cleanList));
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('harayaDataSynced'));

    return { ok: serverResult.ok, book: bookRecord, books: cleanList, error: serverResult.error };
  }

  function persistSubmissionsFast(submissionsArray) {
    if (Array.isArray(submissionsArray) && submissionsArray.length > 0) {
      try {
        localStorage.removeItem('haraya_wiped_non_catalog_at');
        localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
      } catch (e) {}
    }
    try {
      localStorage.setItem('haraya_book_submissions_v1', JSON.stringify(submissionsArray));
      localStorage.setItem('haraya_book_submissions', JSON.stringify(submissionsArray));
    } catch (e) {}
    if (typeof window.saveBookSubmissions === 'function') {
      Promise.resolve(window.saveBookSubmissions(submissionsArray)).catch(() => {});
    }
  }

  window.getAllBookSubmissions = function () {
    if (isSubmissionsWiped()) return [];
    const fromStore = typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
    let fromLocal = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('haraya_book_submissions_v1') || '[]');
      if (Array.isArray(parsed)) fromLocal = parsed;
    } catch (e) {}

    const map = new Map();
    [...(Array.isArray(fromStore) ? fromStore : []), ...fromLocal].forEach((s) => {
      if (!s || !s.submissionId) return;
      const key = String(s.submissionId).trim().toUpperCase();
      const prev = map.get(key);
      map.set(key, prev ? Object.assign({}, prev, s) : Object.assign({}, s));
    });
    return Array.from(map.values()).sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  };

  window.getPendingBookSubmissionsCount = function () {
    if (isSubmissionsWiped()) return 0;
    return window.getAllBookSubmissions().filter(
      (s) => String(s.status || 'Pending').toLowerCase() === 'pending'
    ).length;
  };

  window.setSubmissionStatusFilter = function (val) {
    submissionStatusFilter = val || 'ALL';
    window.renderSubmissionsSection();
  };

  window.resetSubmissionFilters = function () {
    submissionSearchQuery = '';
    submissionStatusFilter = 'ALL';
    window.renderSubmissionsSection();
  };

  // Customer requests deletion of an APPROVED book:
  // - Submission status transitions from Approved -> Deleted (kept in backend with SUB-###)
  // - Published catalog book becomes logically deleted (available: false, logicallyDeleted: true, kept in backend with BK-###)
  window.requestDeleteApprovedCustomerBook = async function (subId) {
    const targetSubId = String(subId || '').trim().toUpperCase();
    if (!targetSubId) return { ok: false, error: 'Missing submission ID.' };

    const submissions = window.getAllBookSubmissions();
    const subIdx = submissions.findIndex(
      (s) => s && String(s.submissionId || '').trim().toUpperCase() === targetSubId
    );
    if (subIdx === -1) return { ok: false, error: 'Submission not found.' };

    const sub = submissions[subIdx];
    const nowMs = Date.now();
    const deletedIso = new Date(nowMs).toISOString();

    submissions[subIdx] = {
      ...sub,
      status: 'Deleted',
      deletedByCustomer: true,
      deletedAt: nowMs,
      updatedAt: nowMs
    };
    persistSubmissionsFast(submissions);

    const books = typeof window.getAllBackendBooks === 'function' ? window.getAllBackendBooks() : [];
    const pubIdUpper = String(sub.publishedBookId || '').trim().toUpperCase();
    const titleLower = String(sub.title || '').trim().toLowerCase();

    const updatedBooks = books.map((b, idx) => {
      if (!b) return b;
      const bkId = `BK-${String(parseSubmissionBookNumber(b, idx)).padStart(3, '0')}`;
      const bSubId = String(b.submissionId || '').trim().toUpperCase();
      const bTitle = String(b.title || '').trim().toLowerCase();
      const matchesPublished =
        (pubIdUpper && bkId === pubIdUpper) ||
        (bSubId && bSubId === targetSubId) ||
        (String(b.uploadedBy || '').toLowerCase() === 'customer' &&
          titleLower &&
          bTitle === titleLower);
      if (!matchesPublished) return b;
      return {
        ...b,
        available: false,
        logicallyDeleted: true,
        deletedAt: deletedIso
      };
    });

    const targetUpdatedBook = updatedBooks.find(
      (b) => b && b.logicallyDeleted === true && b.deletedAt === deletedIso
    );
    let savedBooks = updatedBooks;
    if (targetUpdatedBook) {
      const res = await upsertSingleCatalogBookSafe(targetUpdatedBook, updatedBooks);
      savedBooks = res.books || updatedBooks;
    }

    if (typeof window.syncAndPruneAuthorsDirectory === 'function') {
      window.syncAndPruneAuthorsDirectory(savedBooks);
    }

    if (typeof window.renderActiveDevTab === 'function' && window.activeDevTab === 'submissions') {
      window.renderActiveDevTab();
    }

    return { ok: true, submission: submissions[subIdx], books: savedBooks };
  };

  window.openReviewSubmissionModal = function (subId) {
    const sub = window.getAllBookSubmissions().find(
      (s) => String(s.submissionId) === String(subId)
    );
    if (!sub || typeof openDevModal !== 'function') return;

    const stLower = String(sub.status || 'Pending').toLowerCase();
    const badgeClass =
      stLower === 'approved'
        ? 'ok'
        : stLower === 'rejected' || stLower === 'deleted'
        ? 'err'
        : 'neutral';

    const safeSubIdAttr = escapeAttr(sub.submissionId);
    const safeSubIdHTML = escapeHTML(sub.submissionId);
    const pricing = resolveSubmissionTiers(sub.pricing);
    const genreDisplay = resolveSubmissionGenres(sub).join(', ');
    const cleanSubmitterUser = String(sub.submittedByUsername || '').replace(/^@+/, '');

    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">Review Customer Book Request (${safeSubIdHTML})</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>

      <div style="display:flex; gap:18px; align-items:flex-start; margin-bottom:16px; flex-wrap:wrap;">
        <img src="${escapeAttr(sub.cover || FALLBACK_COVER)}" alt="${escapeAttr(sub.title)}"
          style="width:104px; height:144px; object-fit:cover; border-radius:6px; border:1px solid var(--border-brown); flex-shrink:0;"
          onerror="this.src='${FALLBACK_COVER}'">
        <div style="flex:1; min-width:240px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <span class="status-badge ${badgeClass}">${escapeHTML((sub.status || 'Pending').toUpperCase())}</span>
            <span class="status-badge ${sub.mature ? 'err' : 'ok'}">${sub.mature ? '18+ Mature' : 'All Ages'}</span>
            ${sub.publishedBookId ? `<span class="id-code-pill">${escapeHTML(sub.publishedBookId)}</span>` : ''}
          </div>
          <h3 style="font-size:1.18rem; color:var(--text-cream); margin-bottom:4px;">${escapeHTML(sub.title)}</h3>
          <div style="font-size:0.86rem; color:var(--text-muted); margin-bottom:8px;">
            by <strong style="color:var(--text-cream);">${escapeHTML(sub.author)}</strong>
            • ${escapeHTML(genreDisplay)}
            • Published: ${escapeHTML(sub.published || 'N/A')}
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted); line-height:1.55;">
            Requested by: <strong style="color:var(--text-cream);">${escapeHTML(sub.submittedByName || cleanSubmitterUser || 'Customer')}</strong>
            (${escapeHTML(sub.submittedByCustomerId || 'N/A')}${cleanSubmitterUser ? ` • @${escapeHTML(cleanSubmitterUser)}` : ''})<br>
            Submitted at: ${formatTimestamp(sub.submittedAt)}
            ${
              sub.manuscriptFileName || sub.bookFileName
                ? `<br>Attached File: <strong style="color:var(--text-cream);">${escapeHTML(sub.manuscriptFileName || sub.bookFileName)}</strong>${sub.manuscriptFileSize ? ` (${escapeHTML(sub.manuscriptFileSize)})` : ''}`
                : ''
            }
          </div>
        </div>
      </div>

      <div style="background:rgba(24,20,17,0.95); border:1px solid var(--border-brown); border-radius:8px; padding:12px 14px; margin-bottom:14px;">
        <div style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.6px; color:var(--text-muted); font-weight:700; margin-bottom:6px;">
          Book Description / Synopsis
        </div>
        <p style="font-size:0.85rem; color:var(--text-cream); line-height:1.55; white-space:pre-wrap;">${escapeHTML(sub.desc || 'No description provided.')}</p>
      </div>

      <div style="background:rgba(24,20,17,0.95); border:1px solid var(--border-brown); border-radius:8px; padding:12px 14px; margin-bottom:14px;">
        <div style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.6px; color:var(--text-muted); font-weight:700; margin-bottom:8px;">
          Suggested Rental Tiers
        </div>
        <div style="display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:8px;">
          ${pricing
            .map(
              (p) => `
                <div style="background:rgba(14,12,10,0.95); border:1px solid rgba(140,98,57,0.45); border-radius:6px; padding:8px; text-align:center;">
                  <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHTML(p.duration)}</div>
                  <div style="font-size:0.9rem; font-weight:700; color:var(--text-cream);">₱${Number(p.price).toFixed(2)}</div>
                </div>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="sub-modal-terms-box">
        <div class="sub-modal-terms-title">Approval Notification & Payout Terms</div>
        If <strong>APPROVED</strong>, the customer is notified that their book is published on the website,
        <strong>10%</strong> of each rental payment goes to the system and <strong>90%</strong> goes to the customer,
        they will be notified whenever their book is rented, and payouts are released <strong>monthly (End of Month)</strong>.
      </div>

      ${
        stLower === 'pending'
          ? `
            <div class="dev-field">
              <label for="dev-review-note">Developer Review Note (Optional for approval, recommended for rejection)</label>
              <textarea id="dev-review-note" rows="3" placeholder="Enter feedback or reason for rejection..."></textarea>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px; flex-wrap:wrap;">
              <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
              <button type="button" class="tbl-btn danger" style="padding:8px 16px; font-size:0.82rem;" onclick="rejectBookSubmission('${safeSubIdAttr}', true)">
                Reject
              </button>
              <button type="button" class="tbl-btn approve-btn" style="padding:8px 16px; font-size:0.82rem;" onclick="approveBookSubmission('${safeSubIdAttr}', true)">
                Approve & Publish
              </button>
            </div>
          `
          : `
            <div style="background:rgba(24,20,17,0.95); border:1px solid rgba(140,98,57,0.45); border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:0.82rem; color:var(--text-muted); line-height:1.5;">
              ${
                stLower === 'deleted'
                  ? `<div>Deleted by customer on <strong style="color:var(--text-cream);">${formatTimestamp(sub.deletedAt || sub.updatedAt)}</strong> (logically deleted from frontend; retained in backend).</div>`
                  : `<div>Reviewed by: <strong style="color:var(--text-cream);">${escapeHTML(sub.reviewedBy || '@dev admin')}</strong> on ${formatTimestamp(sub.reviewedAt)}</div>`
              }
              ${
                sub.reviewNote
                  ? `<div style="margin-top:6px;">Review Note: <strong style="color:var(--text-cream);">${escapeHTML(sub.reviewNote)}</strong></div>`
                  : ''
              }
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button type="button" class="dev-btn primary" onclick="closeDevModal()">Close</button>
            </div>
          `
      }
    `);
  };

  window.approveBookSubmission = async function (subId, fromModal) {
    const submissions = window.getAllBookSubmissions();
    const idx = submissions.findIndex((s) => String(s.submissionId) === String(subId));
    if (idx === -1) return;

    const sub = submissions[idx];
    if (String(sub.status).toLowerCase() === 'approved') return;

    const noteFromModal = fromModal
      ? (document.getElementById('dev-review-note')?.value || '').trim()
      : '';

    if (!fromModal && !confirm(`Approve and publish "${sub.title}" to the live Book Collection?`)) {
      return;
    }

    // Sync latest server catalog first so we compute the next Book ID accurately
    if (typeof window.syncDatabaseFromServer === 'function') {
      try {
        await window.syncDatabaseFromServer();
      } catch (e) {}
    }

    const books =
      typeof window.getAllBackendBooks === 'function' ? window.getAllBackendBooks() : [];

    let nextIdNum;
    let nextBookId;
    if (typeof window.getNextGlobalBookId === 'function') {
      const nextObj = window.getNextGlobalBookId(books);
      nextIdNum = nextObj.id;
      nextBookId = nextObj.bookId;
    } else {
      const maxId = books.reduce((max, b, i) => Math.max(max, parseSubmissionBookNumber(b, i)), 0);
      nextIdNum = maxId + 1;
      nextBookId = `BK-${String(nextIdNum).padStart(3, '0')}`;
    }

    const cleanSubmitterUser = String(sub.submittedByUsername || '').replace(/^@+/, '').trim();
    const authorNames = splitSubmissionAuthors(sub.author);
    const authorFormatted =
      authorNames.length > 0 ? authorNames.join(', ') : String(sub.author || '').trim();
    const genreList = resolveSubmissionGenres(sub);
    const genreString = genreList.join(', ');
    const publishedYear = String(sub.published || sub.publishedYear || 'N/A').trim() || 'N/A';
    const txtContent = String(sub.txtContent || sub.fullText || sub.manuscriptText || '');
    const bookFileName = String(sub.bookFileName || sub.manuscriptFileName || '');
    const chapters = Array.isArray(sub.chapters) ? sub.chapters : [];

    const newPublishedBook = {
      id: nextIdNum,
      bookId: nextBookId,
      title: String(sub.title || '').trim(),
      author: authorFormatted,
      authors: authorNames,
      authorId: '',
      genre: genreString,
      genres: genreList,
      category: genreString,
      published: publishedYear,
      publishedYear: publishedYear,
      mature: Boolean(sub.mature),
      available: true,
      logicallyDeleted: false,
      uploadedBy: 'customer',
      cover: sub.cover || FALLBACK_COVER,
      desc: sub.desc || '',
      pricing: resolveSubmissionTiers(sub.pricing),
      bookFileName,
      txtContent,
      fullText: txtContent,
      chapters,
      submittedBy: cleanSubmitterUser,
      submittedByUsername: cleanSubmitterUser,
      submittedByCustomerId: sub.submittedByCustomerId || '',
      submittedByName: sub.submittedByName || cleanSubmitterUser,
      submissionId: sub.submissionId,
      revenueShare: {
        systemPercent: 10,
        ownerPercent: 90,
        payoutSchedule: 'Monthly (End of Month)'
      },
      uploadedAt: new Date().toISOString()
    };

    const nextBooks = deduplicateCatalogByBookId([...books, newPublishedBook]);

    if (typeof window.syncAndPruneAuthorsDirectory === 'function') {
      const syncedAuthors = window.syncAndPruneAuthorsDirectory(nextBooks);
      const authorIdMap = new Map(
        syncedAuthors.map((a) => [String(a.fullName || a.name || '').trim().toLowerCase(), a.authorId])
      );
      const addedBook =
        nextBooks.find(
          (b) =>
            String(b.title || '').trim().toLowerCase() === newPublishedBook.title.toLowerCase() &&
            String(b.author || '').trim().toLowerCase() === newPublishedBook.author.toLowerCase()
        ) || newPublishedBook;
      const resolvedIds = authorNames
        .map((n) => authorIdMap.get(n.toLowerCase()))
        .filter(Boolean);
      if (resolvedIds.length > 0) {
        addedBook.authorId = Array.from(new Set(resolvedIds)).join(', ');
      }
      nextBookId = addedBook.bookId;
    }

    const bookToPublish =
      nextBooks.find(
        (b) =>
          String(b.title || '').trim().toLowerCase() === newPublishedBook.title.toLowerCase() &&
          String(b.author || '').trim().toLowerCase() === newPublishedBook.author.toLowerCase()
      ) || newPublishedBook;

    const upsertRes = await upsertSingleCatalogBookSafe(bookToPublish, nextBooks);
    if (upsertRes.book && upsertRes.book.bookId) {
      nextBookId = upsertRes.book.bookId;
    }

    authorNames.forEach((authorName) => {
      if (typeof window.syncAuthorFromBook === 'function') {
        Promise.resolve(window.syncAuthorFromBook(authorName)).catch(() => {});
      }
    });

    if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
      const cats = getCategories();
      let catChanged = false;
      genreList.forEach((g) => {
        if (!cats.some((c) => String(c).toLowerCase() === g.toLowerCase())) {
          cats.push(g);
          catChanged = true;
        }
      });
      if (catChanged) {
        Promise.resolve(saveCategories(cats)).catch(() => {});
      }
    }

    const reviewer = sessionStorage.getItem('loggedInUser') || '@dev admin';
    submissions[idx] = {
      ...sub,
      status: 'Approved',
      publishedBookId: nextBookId,
      reviewNote: noteFromModal,
      reviewedBy: reviewer,
      reviewedAt: Date.now()
    };
    persistSubmissionsFast(submissions);

    notifyCustomerAboutSubmission(
      sub,
      `Book Upload Approved & Published (${nextBookId})`,
      `Your book "${sub.title}" has been APPROVED to be published on Haraya Aklatan! Revenue Terms: 10% of the rental payment per book will go to the system and 90% will go to you. You will be notified every time your book is rented, and payouts are released monthly (End of Month).${noteFromModal ? ` Developer Note: ${noteFromModal}` : ''}`,
      'APPROVED'
    );

    if (typeof closeDevModal === 'function') closeDevModal();
    if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
    showSubmissionNotice(`Approved "${sub.title}" → published as ${nextBookId} and added to Authors Directory.`);
  };

  window.rejectBookSubmission = async function (subId, fromModal) {
    const submissions = window.getAllBookSubmissions();
    const idx = submissions.findIndex((s) => String(s.submissionId) === String(subId));
    if (idx === -1) return;

    const sub = submissions[idx];
    if (String(sub.status).toLowerCase() === 'rejected') return;

    let reason = '';
    if (fromModal) {
      reason = (document.getElementById('dev-review-note')?.value || '').trim();
    } else {
      const prompted = prompt(`Enter reason for rejecting "${sub.title}" (optional):`, '');
      if (prompted === null) return;
      reason = prompted.trim();
    }

    const finalReason = reason || 'Did not meet publishing guidelines.';
    const reviewer = sessionStorage.getItem('loggedInUser') || '@dev admin';

    submissions[idx] = {
      ...sub,
      status: 'Rejected',
      reviewNote: finalReason,
      reviewedBy: reviewer,
      reviewedAt: Date.now()
    };
    persistSubmissionsFast(submissions);

    notifyCustomerAboutSubmission(
      sub,
      `Book Upload Request Rejected (${sub.submissionId})`,
      `Your book upload request for "${sub.title}" has been REJECTED and will not be published on the website. Developer Note: ${finalReason}`,
      'REJECTED'
    );

    if (typeof closeDevModal === 'function') closeDevModal();
    if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
    showSubmissionNotice(`Rejected request ${sub.submissionId} ("${sub.title}").`, true);
  };

  window.renderSubmissionsSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;

    const allSubs = window.getAllBookSubmissions();
    const pendingCount = allSubs.filter((s) => String(s.status || 'Pending').toLowerCase() === 'pending').length;
    const approvedCount = allSubs.filter((s) => String(s.status || '').toLowerCase() === 'approved').length;
    const rejectedCount = allSubs.filter((s) => String(s.status || '').toLowerCase() === 'rejected').length;
    const deletedCount = allSubs.filter((s) => String(s.status || '').toLowerCase() === 'deleted').length;

    const q = submissionSearchQuery.trim().toLowerCase();
    const filtered = allSubs.filter((s) => {
      const stUpper = String(s.status || 'Pending').toUpperCase();
      if (submissionStatusFilter !== 'ALL' && stUpper !== submissionStatusFilter) return false;
      if (!q) return true;
      const genresJoined = resolveSubmissionGenres(s).join(', ').toLowerCase();
      return (
        String(s.submissionId || '').toLowerCase().includes(q) ||
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.author || '').toLowerCase().includes(q) ||
        genresJoined.includes(q) ||
        String(s.submittedByName || '').toLowerCase().includes(q) ||
        String(s.submittedByUsername || '').toLowerCase().includes(q) ||
        String(s.submittedByCustomerId || '').toLowerCase().includes(q)
      );
    });

    const hasActiveFilters = Boolean(q || submissionStatusFilter !== 'ALL');

    view.innerHTML = `
      <div class="upload-systems-stack">
        <section class="upload-system-panel">
          <div class="upload-system-header">
            <div class="upload-system-title-wrap">
              <div class="upload-system-title-row">
                <span class="upload-system-tag">Developer Upload</span>
                <div class="dev-panel-title">Direct Book Publishing</div>
              </div>
              <div class="upload-system-desc">
                Upload books directly to the live Book Collection (you can also add new genres inside the upload form).
              </div>
            </div>
            <div class="upload-direct-controls">
              <button type="button" class="dev-btn primary" onclick="openUploadBookModal()">+ Add New Book</button>
            </div>
          </div>
        </section>

        <section class="upload-system-panel">
          <div class="upload-system-header with-divider">
            <div class="upload-system-title-wrap">
              <div class="upload-system-title-row">
                <span class="upload-system-tag">Customer Requests</span>
                <div class="dev-panel-title">Customer Book Upload Review Queue</div>
              </div>
              <div class="upload-system-desc">
                Review customer-submitted books and choose <strong>Approved</strong> to publish or <strong>Rejected</strong> to decline with automatic customer notifications.
              </div>
            </div>
            <div class="sub-summary-pills">
              <span class="sub-count-pill pending">Pending: ${pendingCount}</span>
              <span class="sub-count-pill approved">Approved: ${approvedCount}</span>
              <span class="sub-count-pill rejected">Rejected: ${rejectedCount}</span>
              <span class="sub-count-pill rejected">Deleted: ${deletedCount}</span>
            </div>
          </div>

          <div class="upload-policy-strip">
            <span><strong>Revenue Split (Approved Books):</strong> 10% System • 90% Customer</span>
            <span>•</span>
            <span><strong>Rental Alerts:</strong> Auto-notifies customer on every rental</span>
            <span>•</span>
            <span><strong>Payout Schedule:</strong> Monthly (End of Month)</span>
          </div>

          <div class="sub-queue-toolbar">
            <div class="dev-search-box">
              <input type="text" id="dev-submission-search" class="dev-search-input"
                placeholder="Search by Submission ID, Book Title, Author, Genre, or Customer..."
                value="${escapeAttr(submissionSearchQuery)}">
              <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
            </div>

            <select class="dev-select" onchange="setSubmissionStatusFilter(this.value)" title="Filter Requests by Status">
              <option value="ALL" ${submissionStatusFilter === 'ALL' ? 'selected' : ''}>All Statuses (${allSubs.length})</option>
              <option value="PENDING" ${submissionStatusFilter === 'PENDING' ? 'selected' : ''}>Pending (${pendingCount})</option>
              <option value="APPROVED" ${submissionStatusFilter === 'APPROVED' ? 'selected' : ''}>Approved (${approvedCount})</option>
              <option value="REJECTED" ${submissionStatusFilter === 'REJECTED' ? 'selected' : ''}>Rejected (${rejectedCount})</option>
              <option value="DELETED" ${submissionStatusFilter === 'DELETED' ? 'selected' : ''}>Deleted (${deletedCount})</option>
            </select>

            ${hasActiveFilters ? `<button type="button" class="dev-btn" onclick="resetSubmissionFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>` : ''}
          </div>

          <div class="dev-table-wrap">
            <table class="dev-table">
              <thead>
                <tr>
                  <th>Submission ID</th>
                  <th>Book Details</th>
                  <th>Author & Genre</th>
                  <th>Requested By</th>
                  <th>Submitted Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filtered.length === 0
                    ? `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--text-muted);">${hasActiveFilters ? 'No customer upload requests matched your filter. <button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetSubmissionFilters()">Reset Filters</button>' : 'No customer book upload requests yet.'}</td></tr>`
                    : filtered
                        .map((s) => {
                          const stUpper = String(s.status || 'Pending').toUpperCase();
                          const isPending = stUpper === 'PENDING';
                          const badgeClass =
                            stUpper === 'APPROVED'
                              ? 'ok'
                              : stUpper === 'REJECTED' || stUpper === 'DELETED'
                              ? 'err'
                              : 'neutral';
                          const safeSubIdAttr = escapeAttr(s.submissionId);
                          const safeSubIdHTML = escapeHTML(s.submissionId);
                          const cleanUser = String(s.submittedByUsername || '').replace(/^@+/, '');
                          const genreDisplay = resolveSubmissionGenres(s).join(', ');
                          return `
                            <tr>
                              <td>
                                <span class="id-code-pill">${safeSubIdHTML}</span>
                                ${s.publishedBookId ? `<div style="font-family:monospace; font-size:0.72rem; color:#7ee276; margin-top:4px;">→ ${escapeHTML(s.publishedBookId)}</div>` : ''}
                              </td>
                              <td>
                                <div style="display:flex; align-items:center; gap:12px;">
                                  <img src="${escapeAttr(s.cover || FALLBACK_COVER)}" alt="${escapeAttr(s.title)}"
                                    style="width:40px; height:54px; object-fit:cover; border-radius:4px; border:1px solid var(--border-brown); flex-shrink:0;"
                                    onerror="this.src='${FALLBACK_COVER}'">
                                  <div>
                                    <div style="font-weight:700; color:var(--text-cream);">${escapeHTML(s.title)}</div>
                                    <div style="font-size:0.74rem; color:var(--text-muted);">
                                      Published: ${escapeHTML(s.published || 'N/A')} • ${s.mature ? '18+' : 'All Ages'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div style="font-weight:600;">${escapeHTML(s.author)}</div>
                                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHTML(genreDisplay)}</div>
                              </td>
                              <td>
                                <div style="font-weight:700;">${escapeHTML(s.submittedByName || cleanUser || 'Customer')}</div>
                                <div style="font-family:monospace; font-size:0.74rem; color:var(--text-muted);">
                                  ${escapeHTML(s.submittedByCustomerId || '')}${cleanUser ? ` (@${escapeHTML(cleanUser)})` : ''}
                                </div>
                              </td>
                              <td style="white-space:nowrap;">${formatTimestamp(s.submittedAt)}</td>
                              <td><span class="status-badge ${badgeClass}">${stUpper}</span></td>
                              <td style="white-space:nowrap;">
                                <div class="table-action-group">
                                  <button type="button" class="tbl-btn" onclick="openReviewSubmissionModal('${safeSubIdAttr}')">${isPending ? 'Review' : 'Details'}</button>
                                  ${
                                    isPending
                                      ? `
                                        <button type="button" class="tbl-btn approve-btn" onclick="approveBookSubmission('${safeSubIdAttr}', false)">Approve</button>
                                        <button type="button" class="tbl-btn danger" onclick="rejectBookSubmission('${safeSubIdAttr}', false)">Reject</button>
                                      `
                                      : ''
                                  }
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
        </section>
      </div>
    `;

    const inp = document.getElementById('dev-submission-search');
    if (inp) {
      inp.addEventListener('input', (e) => {
        submissionSearchQuery = e.target.value;
        window.renderSubmissionsSection();
        const el = document.getElementById('dev-submission-search');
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
    const isTyping = activeInp && activeInp.id === 'dev-submission-search';
    const modal = document.getElementById('dev-modal');
    const isModalOpen = modal && modal.classList.contains('open');
    if (
      view &&
      !isTyping &&
      !isModalOpen &&
      typeof window.activeDevTab !== 'undefined' &&
      window.activeDevTab === 'submissions'
    ) {
      window.renderSubmissionsSection();
    }
  });
})();
