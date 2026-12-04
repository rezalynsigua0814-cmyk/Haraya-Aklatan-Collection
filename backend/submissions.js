// backend/submissions.js
// Book Upload Section structured into 2 distinct systems:
// 1. Developer Direct Upload (+ Add New Book — with inline + Category inside the modal)
// 2. Customer Book Upload Requests (Developer Review Queue with APPROVED / REJECTED actions & customer notifications)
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

  (function injectBookUploadSectionStyles() {
    if (document.getElementById('backend-book-upload-dual-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-book-upload-dual-styles';
    style.textContent = `
      .upload-systems-stack {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .upload-system-panel {
        width: 100%;
        background: rgba(13, 11, 10, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 12px;
        padding: 22px 26px;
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
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatTimestamp(ts) {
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

  function resolveSubmissionTiers(pricing) {
    if (typeof window.normalizeBookPricingTiers === 'function') {
      return window.normalizeBookPricingTiers(pricing);
    }
    if (Array.isArray(pricing) && pricing.length > 0) {
      return pricing;
    }
    return DEFAULT_TIERS.map((t) => ({ ...t }));
  }

  function notifyCustomerAboutSubmission(submission, title, message, eventSuffix) {
    const rawUser = String(submission.submittedByUsername || '').trim();
    const cleanUser = rawUser.replace(/^@+/, '').trim().toLowerCase();
    if (!cleanUser) return;
    const targetKeys = Array.from(
      new Set([
        `haraya_notifs_v2_${cleanUser}`,
        rawUser ? `haraya_notifs_v2_${rawUser.toLowerCase()}` : ''
      ])
    ).filter(Boolean);
    const now = Date.now();
    const evtId = `SUB_${eventSuffix || 'REVIEW'}_${submission.submissionId}_${now}`;
    targetKeys.forEach((notifKey) => {
      try {
        const existing = JSON.parse(localStorage.getItem(notifKey) || '[]');
        const list = Array.isArray(existing) ? existing : [];
        list.unshift({
          id: `NTF-${now}-${Math.floor(Math.random() * 1000)}`,
          eventId: evtId,
          title: title,
          message: message,
          createdAt: now,
          read: false
        });
        localStorage.setItem(notifKey, JSON.stringify(list));
      } catch (e) {}
    });
  }

  async function saveUpdatedCatalogBooks(booksArray) {
    try {
      localStorage.setItem('haraya_catalog_data', JSON.stringify(booksArray));
      localStorage.setItem('haraya_books', JSON.stringify(booksArray));
    } catch (e) {}
    if (typeof saveCatalog === 'function') {
      await saveCatalog(booksArray);
    }
    try {
      await fetch('http://localhost:3000/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booksArray)
      });
    } catch (e) {}
  }

  window.getAllBookSubmissions = function () {
    const list = typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
    return [...list].sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  };

  window.getPendingBookSubmissionsCount = function () {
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

  window.openReviewSubmissionModal = function (subId) {
    const sub = window.getAllBookSubmissions().find(
      (s) => String(s.submissionId) === String(subId)
    );
    if (!sub || typeof openDevModal !== 'function') return;
    const stLower = String(sub.status || 'Pending').toLowerCase();
    const badgeClass =
      stLower === 'approved' ? 'ok' : stLower === 'rejected' ? 'err' : 'neutral';
    const safeSubIdAttr = escapeAttr(sub.submissionId);
    const safeSubIdHTML = escapeHTML(sub.submissionId);
    const pricing = resolveSubmissionTiers(sub.pricing);
    const cleanSubmitterUser = String(sub.submittedByUsername || '').replace(/^@+/, '');

    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">Review Customer Book Request (${safeSubIdHTML})</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <div style="display:flex; gap:16px; align-items:flex-start; margin-bottom:16px; flex-wrap:wrap;">
        <img src="${escapeAttr(sub.cover || FALLBACK_COVER)}" alt="${escapeAttr(sub.title)}"
          style="width:96px; height:136px; object-fit:cover; border-radius:6px; border:1px solid var(--border-brown); flex-shrink:0;"
          onerror="this.src='${FALLBACK_COVER}'">
        <div style="flex:1; min-width:220px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <span class="status-badge ${badgeClass}">${escapeHTML((sub.status || 'Pending').toUpperCase())}</span>
            <span class="status-badge ${sub.mature ? 'err' : 'ok'}">${sub.mature ? '18+ Mature' : 'All Ages'}</span>
            ${sub.publishedBookId ? `<span class="id-code-pill">${escapeHTML(sub.publishedBookId)}</span>` : ''}
          </div>
          <h3 style="font-size:1.18rem; color:var(--text-cream); margin-bottom:4px;">${escapeHTML(sub.title)}</h3>
          <div style="font-size:0.86rem; color:var(--text-muted); margin-bottom:8px;">
            by <strong style="color:var(--text-cream);">${escapeHTML(sub.author)}</strong>
            • ${escapeHTML(sub.genre || sub.category || 'General')}
            • Published: ${escapeHTML(sub.published || 'N/A')}
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted); line-height:1.55;">
            Requested by: <strong style="color:var(--text-cream);">${escapeHTML(sub.submittedByName || cleanSubmitterUser || 'Customer')}</strong>
            (${escapeHTML(sub.submittedByCustomerId || 'N/A')}${cleanSubmitterUser ? ` • @${escapeHTML(cleanSubmitterUser)}` : ''})<br>
            Submitted at: ${formatTimestamp(sub.submittedAt)}
            ${
              sub.manuscriptFileName
                ? `<br>Attached File: <strong style="color:var(--text-cream);">${escapeHTML(sub.manuscriptFileName)}</strong> (${escapeHTML(sub.manuscriptFileSize || '')})`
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
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(100px, 1fr)); gap:8px;">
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
              <div>Reviewed by: <strong style="color:var(--text-cream);">${escapeHTML(sub.reviewedBy || '@dev admin')}</strong> on ${formatTimestamp(sub.reviewedAt)}</div>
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

    const books = typeof getAllBackendBooks === 'function' ? getAllBackendBooks() : [];
    const maxId = books.reduce((max, b, i) => {
      const num =
        parseInt(
          String(b.bookId || b.id || i + 1)
            .replace(/\D/g, '')
            .replace(/^1000*/, ''),
          10
        ) || i + 1;
      return Math.max(max, num);
    }, 0);
    const nextIdNum = maxId + 1;
    const nextBookId = `BK-${String(nextIdNum).padStart(3, '0')}`;
    const cleanSubmitterUser = String(sub.submittedByUsername || '').replace(/^@+/, '').trim();

    const newPublishedBook = {
      id: nextIdNum,
      bookId: nextBookId,
      title: sub.title,
      author: sub.author,
      genre: sub.genre || sub.category || 'Classic',
      category: sub.genre || sub.category || 'Classic',
      published: sub.published || 'N/A',
      mature: Boolean(sub.mature),
      available: true,
      cover: sub.cover || FALLBACK_COVER,
      desc: sub.desc || '',
      pricing: resolveSubmissionTiers(sub.pricing),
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

    books.push(newPublishedBook);
    await saveUpdatedCatalogBooks(books);

    if (typeof syncAuthorFromBook === 'function') {
      await syncAuthorFromBook(sub.author);
    }

    if (typeof getCategories === 'function' && typeof saveCategories === 'function') {
      const cats = getCategories();
      const resolvedGenre = sub.genre || sub.category;
      if (resolvedGenre && !cats.some((c) => c.toLowerCase() === resolvedGenre.toLowerCase())) {
        cats.push(resolvedGenre);
        await saveCategories(cats);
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

    if (typeof window.saveBookSubmissions === 'function') {
      await window.saveBookSubmissions(submissions);
    }

    notifyCustomerAboutSubmission(
      sub,
      `Book Upload Approved & Published (${nextBookId})`,
      `Your book "${sub.title}" has been APPROVED to be published on Haraya Aklatan! Revenue Terms: 10% of the rental payment per book will go to the system, and the remaining 90% will go to you. The system will notify you whenever your book is rented, and payouts are processed monthly (End of Month).${noteFromModal ? ` Developer Note: ${noteFromModal}` : ''}`,
      'APPROVED'
    );

    if (typeof closeDevModal === 'function') closeDevModal();
    if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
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

    if (typeof window.saveBookSubmissions === 'function') {
      await window.saveBookSubmissions(submissions);
    }

    notifyCustomerAboutSubmission(
      sub,
      `Book Upload Request Rejected (${sub.submissionId})`,
      `Your book upload request for "${sub.title}" has been REJECTED and will not be published on the website. Developer Note: ${finalReason}`,
      'REJECTED'
    );

    if (typeof closeDevModal === 'function') closeDevModal();
    if (typeof renderActiveDevTab === 'function') renderActiveDevTab();
  };

  window.renderSubmissionsSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;

    const allSubs = window.getAllBookSubmissions();
    const pendingCount = allSubs.filter((s) => String(s.status || 'Pending').toLowerCase() === 'pending').length;
    const approvedCount = allSubs.filter((s) => String(s.status || '').toLowerCase() === 'approved').length;
    const rejectedCount = allSubs.filter((s) => String(s.status || '').toLowerCase() === 'rejected').length;

    const q = submissionSearchQuery.trim().toLowerCase();
    const filtered = allSubs.filter((s) => {
      const stUpper = String(s.status || 'Pending').toUpperCase();
      if (submissionStatusFilter !== 'ALL' && stUpper !== submissionStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(s.submissionId || '').toLowerCase().includes(q) ||
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.author || '').toLowerCase().includes(q) ||
        String(s.genre || '').toLowerCase().includes(q) ||
        String(s.submittedByName || '').toLowerCase().includes(q) ||
        String(s.submittedByUsername || '').toLowerCase().includes(q) ||
        String(s.submittedByCustomerId || '').toLowerCase().includes(q)
      );
    });

    const hasActiveFilters = Boolean(q || submissionStatusFilter !== 'ALL');

    view.innerHTML = `
      <div class="upload-systems-stack">
        <!-- SYSTEM 1: DEVELOPER DIRECT UPLOAD -->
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

        <!-- SYSTEM 2: CUSTOMER BOOK UPLOAD REQUESTS -->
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
            </select>
            ${
              hasActiveFilters
                ? `<button type="button" class="dev-btn" onclick="resetSubmissionFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
                : ''
            }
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
                    ? `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--text-muted);">
                        ${
                          hasActiveFilters
                            ? 'No customer upload requests matched your filter. <button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetSubmissionFilters()">Reset Filters</button>'
                            : 'No customer book upload requests yet.'
                        }
                      </td></tr>`
                    : filtered
                        .map((s) => {
                          const stUpper = String(s.status || 'Pending').toUpperCase();
                          const isPending = stUpper === 'PENDING';
                          const badgeClass =
                            stUpper === 'APPROVED' ? 'ok' : stUpper === 'REJECTED' ? 'err' : 'neutral';
                          const safeSubIdAttr = escapeAttr(s.submissionId);
                          const safeSubIdHTML = escapeHTML(s.submissionId);
                          const cleanUser = String(s.submittedByUsername || '').replace(/^@+/, '');
                          return `
                            <tr>
                              <td>
                                <span class="id-code-pill">${safeSubIdHTML}</span>
                                ${
                                  s.publishedBookId
                                    ? `<div style="font-family:monospace; font-size:0.72rem; color:#7ee276; margin-top:4px;">→ ${escapeHTML(s.publishedBookId)}</div>`
                                    : ''
                                }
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
                                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHTML(s.genre || s.category || 'General')}</div>
                              </td>
                              <td>
                                <div style="font-weight:700;">${escapeHTML(s.submittedByName || cleanUser || 'Customer')}</div>
                                <div style="font-family:monospace; font-size:0.74rem; color:var(--text-muted);">
                                  ${escapeHTML(s.submittedByCustomerId || '')}${cleanUser ? ` (@${escapeHTML(cleanUser)})` : ''}
                                </div>
                              </td>
                              <td style="white-space:nowrap;">${formatTimestamp(s.submittedAt)}</td>
                              <td>
                                <span class="status-badge ${badgeClass}">${stUpper}</span>
                              </td>
                              <td>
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
})();