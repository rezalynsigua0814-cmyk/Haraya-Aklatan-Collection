// frontend/upload-book.js
// Customer Book Upload Portal with live cover preview, automatic image compression,
// localStorage quota protection, and real-time sync with Backend Book Upload Review Queue.

(function () {
  const SUBMISSIONS_STORAGE_KEY = 'haraya_book_submissions_v1';
  const FALLBACK_COVER =
    'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400';

  const DEFAULT_TIERS = [
    { duration: '7 Days', days: 7, price: 85 },
    { duration: '15 Days', days: 15, price: 150 },
    { duration: '30 Days', days: 30, price: 250 },
    { duration: '60 Days', days: 60, price: 450 },
    { duration: '90 Days', days: 90, price: 600 }
  ];

  // Fallback storage helpers in case shared/catalog-data.js does not define them
  if (typeof window.getBookSubmissions !== 'function') {
    window.getBookSubmissions = function () {
      try {
        const raw = localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    };
  }

  if (typeof window.saveBookSubmissions !== 'function') {
    window.saveBookSubmissions = async function (list) {
      try {
        localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(list || []));
      } catch (e) {
        console.error('Failed to save book submissions:', e);
        return false;
      }
      try {
        await fetch('http://localhost:3000/api/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(list || [])
        });
      } catch (e) {}
      return true;
    };
  }

  let uploadedCoverDataUrl = '';
  let lastSubmissionStatusMsg = '';
  let lastSubmissionStatusType = 'ok';

  (function injectUploadBookStyles() {
    if (document.getElementById('haraya-upload-book-styles')) return;
    const style = document.createElement('style');
    style.id = 'haraya-upload-book-styles';
    style.textContent = `
      .upload-portal-grid {
        display: grid;
        grid-template-columns: 1.25fr 0.95fr;
        gap: 22px;
        margin-top: 16px;
        align-items: start;
      }
      @media (max-width: 960px) {
        .upload-portal-grid {
          grid-template-columns: 1fr;
        }
      }
      .upload-card-box {
        background: rgba(14, 12, 10, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 22px 24px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.78);
      }
      .upload-card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 14px;
      }
      .upload-card-title {
        font-size: 1.08rem;
        font-weight: 700;
        color: var(--text-cream);
      }
      .upload-card-tag {
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .upload-pending-tag {
        font-size: 0.78rem;
        font-weight: 700;
        color: #f3b169;
      }
      .upload-feedback-banner {
        font-size: 0.84rem;
        font-weight: 700;
        margin-bottom: 14px;
        min-height: 18px;
      }
      .upload-feedback-banner.ok {
        color: #7ee276;
      }
      .upload-feedback-banner.err {
        color: #ff9c99;
      }
      .upload-form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        margin-bottom: 14px;
      }
      @media (max-width: 600px) {
        .upload-form-row {
          grid-template-columns: 1fr;
        }
      }
      .upload-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 14px;
      }
      .upload-form-row .upload-field {
        margin-bottom: 0;
      }
      .upload-field label {
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .upload-field input,
      .upload-field select,
      .upload-field textarea {
        width: 100%;
        padding: 10px 12px;
        background: rgba(24, 20, 17, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 6px;
        color: var(--text-cream);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.85rem;
        outline: none;
      }
      .upload-field input:focus,
      .upload-field select:focus,
      .upload-field textarea:focus {
        border-color: var(--accent-primary);
        box-shadow: 0 0 8px var(--accent-glow);
      }
      .upload-preview-box {
        display: flex;
        align-items: center;
        gap: 14px;
        background: rgba(20, 16, 13, 0.94);
        border: 1px solid rgba(140, 98, 57, 0.5);
        border-radius: 8px;
        padding: 12px 14px;
        margin-bottom: 16px;
      }
      .upload-preview-thumb {
        width: 54px;
        height: 76px;
        object-fit: cover;
        border-radius: 6px;
        border: 1px solid var(--border-brown);
        flex-shrink: 0;
        background: #14100d;
      }
      .upload-preview-title {
        font-size: 0.84rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 4px;
      }
      .upload-preview-desc {
        font-size: 0.76rem;
        color: var(--text-muted);
        line-height: 1.45;
      }
      .upload-tiers-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 640px) {
        .upload-tiers-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      .upload-tier-mini label {
        display: block;
        font-size: 0.7rem;
        color: var(--text-muted);
        margin-bottom: 4px;
      }
      .upload-my-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-height: 680px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .upload-sub-card {
        display: flex;
        gap: 12px;
        background: rgba(22, 18, 15, 0.95);
        border: 1px solid rgba(140, 98, 57, 0.5);
        border-radius: 8px;
        padding: 12px 14px;
        align-items: flex-start;
      }
      .upload-sub-cover {
        width: 52px;
        height: 74px;
        object-fit: cover;
        border-radius: 5px;
        border: 1px solid var(--border-brown);
        flex-shrink: 0;
      }
      .upload-sub-info {
        flex: 1;
        min-width: 0;
      }
      .upload-sub-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .upload-sub-id {
        font-family: monospace;
        font-size: 0.74rem;
        font-weight: 700;
        color: var(--text-muted);
      }
      .upload-status-pill {
        font-size: 0.68rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 999px;
        text-transform: uppercase;
        letter-spacing: 0.4px;
      }
      .upload-status-pill.pending {
        background: rgba(217, 130, 43, 0.16);
        border: 1px solid #d9822b;
        color: #f3b169;
      }
      .upload-status-pill.approved {
        background: rgba(75, 181, 67, 0.16);
        border: 1px solid var(--status-ok);
        color: #7ee276;
      }
      .upload-status-pill.rejected {
        background: rgba(217, 83, 79, 0.16);
        border: 1px solid var(--status-err);
        color: #ff9c99;
      }
      .upload-sub-title {
        font-size: 0.94rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 2px;
      }
      .upload-sub-meta {
        font-size: 0.76rem;
        color: var(--text-muted);
        line-height: 1.45;
      }
      .upload-sub-note {
        margin-top: 6px;
        font-size: 0.76rem;
        color: #d8d3c8;
        background: rgba(14, 11, 9, 0.9);
        border-left: 2px solid var(--border-brown);
        padding: 5px 8px;
        border-radius: 4px;
      }
    `;
    document.head.appendChild(style);
  })();

  function escapeUploadHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeUploadAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatUploadDate(ts) {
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

  function formatFileSize(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  function getCurrentSubmitterInfo() {
    if (typeof getCurrentUserRecord === 'function') {
      const rec = getCurrentUserRecord();
      if (rec) {
        return {
          customerId: String(rec.customerId || 'CUST-001').trim().toUpperCase(),
          username: String(rec.username || sessionStorage.getItem('loggedInUser') || 'Customer')
            .replace(/^@+/, '')
            .trim(),
          fullName: String(rec.fullName || rec.username || 'Customer').trim()
        };
      }
    }
    const rawUser = String(sessionStorage.getItem('loggedInUser') || 'Customer')
      .replace(/^@+/, '')
      .trim();
    const first = sessionStorage.getItem('loggedInFirstName') || '';
    const last = sessionStorage.getItem('loggedInLastName') || '';
    return {
      customerId: String(sessionStorage.getItem('loggedInCustomerId') || 'CUST-001')
        .trim()
        .toUpperCase(),
      username: rawUser,
      fullName: `${first} ${last}`.trim() || rawUser
    };
  }

  function getAvailableUploadGenres() {
    const dbCats = typeof getCategories === 'function' ? getCategories() : [];
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const bookGenres = (Array.isArray(catalog) ? catalog : [])
      .map((b) => b && (b.genre || b.category))
      .filter(Boolean);

    return Array.from(
      new Set([
        'Classic',
        'Poetry',
        'Folklore',
        'Historical Fiction',
        'History',
        'Mystery',
        'Contemporary',
        ...dbCats,
        ...bookGenres
      ])
    );
  }

  // Compresses uploaded cover image so it stays small (~20-50 KB) and never hits localStorage quota
  function compressBookCoverImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve('');
        img.onload = () => {
          try {
            const maxW = 360;
            const maxH = 520;
            let w = img.width;
            let h = img.height;
            const ratio = Math.min(maxW / w, maxH / h, 1);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.78));
          } catch (e) {
            resolve('');
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getMyBookSubmissions() {
    const all = typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
    const me = getCurrentSubmitterInfo();
    const myUserLower = me.username.toLowerCase();
    const myIdUpper = me.customerId.toUpperCase();

    return all
      .filter((s) => {
        if (!s) return false;
        const sUser = String(s.submittedByUsername || '')
          .replace(/^@+/, '')
          .trim()
          .toLowerCase();
        const sId = String(s.submittedByCustomerId || '').trim().toUpperCase();
        return (myUserLower && sUser === myUserLower) || (myIdUpper && sId === myIdUpper);
      })
      .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  }

  window.handleUploadCoverUrlInput = function (val) {
    const previewImg = document.getElementById('upload-live-cover-img');
    if (!previewImg) return;
    const trimmed = String(val || '').trim();
    if (trimmed) {
      uploadedCoverDataUrl = '';
      previewImg.src = trimmed;
    } else if (!uploadedCoverDataUrl) {
      previewImg.src = FALLBACK_COVER;
    }
  };

  window.handleUploadCoverFileChange = async function (event) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    const previewImg = document.getElementById('upload-live-cover-img');
    if (!file) {
      uploadedCoverDataUrl = '';
      if (previewImg) previewImg.src = FALLBACK_COVER;
      return;
    }
    const compressed = await compressBookCoverImage(file);
    if (compressed) {
      uploadedCoverDataUrl = compressed;
      if (previewImg) previewImg.src = compressed;
    }
  };

  window.submitCustomerBookUpload = async function (event) {
    if (event) event.preventDefault();

    const title = (document.getElementById('cust-upload-title')?.value || '').trim();
    const author = (document.getElementById('cust-upload-author')?.value || '').trim();
    const genre = (document.getElementById('cust-upload-genre')?.value || 'Classic').trim();
    const published = (document.getElementById('cust-upload-year')?.value || '').trim() || 'N/A';
    const coverUrl = (document.getElementById('cust-upload-cover-url')?.value || '').trim();
    const mature = document.getElementById('cust-upload-mature')?.value === 'true';
    const desc = (document.getElementById('cust-upload-desc')?.value || '').trim();
    const manuscriptInput = document.getElementById('cust-upload-manuscript');
    const manuscriptFile =
      manuscriptInput && manuscriptInput.files && manuscriptInput.files[0]
        ? manuscriptInput.files[0]
        : null;

    if (!title || !author || !desc) {
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg = 'Please fill in all required fields (Title, Author, and Description).';
      window.renderUploadBookPortal();
      return;
    }

    const pricing = [
      { duration: '7 Days', days: 7, price: parseFloat(document.getElementById('cust-price-7d')?.value) || 85 },
      { duration: '15 Days', days: 15, price: parseFloat(document.getElementById('cust-price-15d')?.value) || 150 },
      { duration: '30 Days', days: 30, price: parseFloat(document.getElementById('cust-price-30d')?.value) || 250 },
      { duration: '60 Days', days: 60, price: parseFloat(document.getElementById('cust-price-60d')?.value) || 450 },
      { duration: '90 Days', days: 90, price: parseFloat(document.getElementById('cust-price-90d')?.value) || 600 }
    ];

    const allSubs = typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
    const maxSubNum = allSubs.reduce((max, s) => {
      const n = parseInt(String((s && s.submissionId) || '').replace(/\D/g, ''), 10) || 0;
      return Math.max(max, n);
    }, 0);
    const nextSubId = `SUB-${String(maxSubNum + 1).padStart(3, '0')}`;

    const me = getCurrentSubmitterInfo();
    const finalCover = uploadedCoverDataUrl || coverUrl || FALLBACK_COVER;

    const newSubmission = {
      submissionId: nextSubId,
      title: title,
      author: author,
      genre: genre,
      category: genre,
      published: published,
      mature: mature,
      cover: finalCover,
      desc: desc,
      pricing: pricing,
      manuscriptFileName: manuscriptFile ? manuscriptFile.name : '',
      manuscriptFileSize: manuscriptFile ? formatFileSize(manuscriptFile.size) : '',
      submittedByUsername: me.username,
      submittedByName: me.fullName,
      submittedByCustomerId: me.customerId,
      submittedAt: Date.now(),
      status: 'Pending'
    };

    const updatedList = [newSubmission, ...allSubs];

    // Save directly to localStorage AND via saveBookSubmissions so both tabs stay in sync
    let savedOk = true;
    try {
      localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(updatedList));
    } catch (err) {
      // If cover image still caused quota overflow, retry with fallback cover URL
      newSubmission.cover = coverUrl || FALLBACK_COVER;
      try {
        localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(updatedList));
      } catch (err2) {
        savedOk = false;
      }
    }

    if (savedOk && typeof window.saveBookSubmissions === 'function') {
      await window.saveBookSubmissions(updatedList);
    }

    if (!savedOk) {
      lastSubmissionStatusType = 'err';
      lastSubmissionStatusMsg =
        'Could not save submission because browser storage is full. Try clearing old browser data or using a cover image URL.';
      window.renderUploadBookPortal();
      return;
    }

    uploadedCoverDataUrl = '';
    lastSubmissionStatusType = 'ok';
    lastSubmissionStatusMsg = `"${title}" (${nextSubId}) was sent to the developer for review!`;
    window.renderUploadBookPortal();
  };

  window.renderUploadBookPortal = function () {
    const container = document.getElementById('dynamic-content');
    if (!container) return;

    const genres = getAvailableUploadGenres();
    const mySubs = getMyBookSubmissions();
    const pendingCount = mySubs.filter(
      (s) => String(s.status || 'Pending').toLowerCase() === 'pending'
    ).length;

    container.innerHTML = `
      <div class="section-header-row" style="margin-top: 8px;">
        <div class="section-title-group">
          <div class="section-heading">Upload a Book</div>
          <div class="section-subtitle">Submit your book to Haraya Aklatan — all uploads are reviewed by our developer before publishing</div>
        </div>
      </div>

      <div class="upload-portal-grid">
        <!-- LEFT: BOOK SUBMISSION FORM -->
        <div class="upload-card-box">
          <div class="upload-card-header">
            <div class="upload-card-title">Book Submission Form</div>
            <div class="upload-card-tag">Requires Developer Approval</div>
          </div>

          ${
            lastSubmissionStatusMsg
              ? `<div class="upload-feedback-banner ${lastSubmissionStatusType}">${escapeUploadHTML(lastSubmissionStatusMsg)}</div>`
              : ''
          }

          <form id="customer-book-upload-form" onsubmit="submitCustomerBookUpload(event)">
            <div class="upload-form-row">
              <div class="upload-field">
                <label for="cust-upload-title">Book Title *</label>
                <input type="text" id="cust-upload-title" required placeholder="Enter book title">
              </div>
              <div class="upload-field">
                <label for="cust-upload-author">Author Full Name *</label>
                <input type="text" id="cust-upload-author" required placeholder="e.g., Nick Joaquin">
              </div>
            </div>

            <div class="upload-form-row">
              <div class="upload-field">
                <label for="cust-upload-genre">Genre / Category *</label>
                <select id="cust-upload-genre" required>
                  ${genres
                    .map(
                      (g) =>
                        `<option value="${escapeUploadAttr(g)}">${escapeUploadHTML(g)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="upload-field">
                <label for="cust-upload-year">Published Year</label>
                <input type="text" id="cust-upload-year" placeholder="e.g., 2026">
              </div>
            </div>

            <div class="upload-form-row">
              <div class="upload-field">
                <label for="cust-upload-cover-url">Cover Image URL (Optional)</label>
                <input type="text" id="cust-upload-cover-url" placeholder="https://..." oninput="handleUploadCoverUrlInput(this.value)">
              </div>
              <div class="upload-field">
                <label for="cust-upload-cover-file">Or Upload Cover Photo</label>
                <input type="file" id="cust-upload-cover-file" accept="image/*" onchange="handleUploadCoverFileChange(event)">
              </div>
            </div>

            <div class="upload-preview-box">
              <img id="upload-live-cover-img" src="${FALLBACK_COVER}" alt="Live Cover Preview" class="upload-preview-thumb" onerror="this.src='${FALLBACK_COVER}'">
              <div>
                <div class="upload-preview-title">Live Cover Preview</div>
                <div class="upload-preview-desc">Paste an image link or upload a cover photo. If left blank, a default literary cover is used.</div>
              </div>
            </div>

            <div class="upload-form-row">
              <div class="upload-field">
                <label for="cust-upload-mature">Target Audience</label>
                <select id="cust-upload-mature">
                  <option value="false">All Age (General Patronage)</option>
                  <option value="true">18+ (Adults Only)</option>
                </select>
              </div>
              <div class="upload-field">
                <label for="cust-upload-manuscript">Manuscript / Book File (Optional)</label>
                <input type="file" id="cust-upload-manuscript" accept=".pdf,.epub,.doc,.docx,.txt">
              </div>
            </div>

            <div class="upload-field">
              <label>Suggested Rental Pricing Tiers (₱)</label>
              <div class="upload-tiers-grid">
                <div class="upload-tier-mini">
                  <label for="cust-price-7d">7 Days</label>
                  <input type="number" id="cust-price-7d" value="85" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-15d">15 Days</label>
                  <input type="number" id="cust-price-15d" value="150" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-30d">30 Days</label>
                  <input type="number" id="cust-price-30d" value="250" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-60d">60 Days</label>
                  <input type="number" id="cust-price-60d" value="450" min="1" step="0.01" required>
                </div>
                <div class="upload-tier-mini">
                  <label for="cust-price-90d">90 Days</label>
                  <input type="number" id="cust-price-90d" value="600" min="1" step="0.01" required>
                </div>
              </div>
            </div>

            <div class="upload-field">
              <label for="cust-upload-desc">Book Description / Synopsis *</label>
              <textarea id="cust-upload-desc" rows="3" required placeholder="Brief summary of your book..."></textarea>
            </div>

            <button type="submit" class="form-btn">Submit Book for Review</button>
          </form>
        </div>

        <!-- RIGHT: MY SUBMITTED BOOKS -->
        <div class="upload-card-box">
          <div class="upload-card-header">
            <div class="upload-card-title">My Submitted Books (${mySubs.length})</div>
            <div class="upload-pending-tag">${pendingCount} Pending</div>
          </div>

          ${
            mySubs.length === 0
              ? `<p style="color: var(--text-muted); font-size: 0.85rem; line-height: 1.55;">
                   You haven't uploaded any books yet. Fill out the form on the left to submit a book for developer review.
                 </p>`
              : `<div class="upload-my-list">
                  ${mySubs
                    .map((s) => {
                      const stLower = String(s.status || 'Pending').toLowerCase();
                      const pillClass =
                        stLower === 'approved'
                          ? 'approved'
                          : stLower === 'rejected'
                          ? 'rejected'
                          : 'pending';
                      return `
                        <div class="upload-sub-card">
                          <img src="${escapeUploadAttr(s.cover || FALLBACK_COVER)}"
                               alt="${escapeUploadAttr(s.title)}"
                               class="upload-sub-cover"
                               onerror="this.src='${FALLBACK_COVER}'">
                          <div class="upload-sub-info">
                            <div class="upload-sub-top">
                              <span class="upload-sub-id">${escapeUploadHTML(s.submissionId)}${s.publishedBookId ? ` → ${escapeUploadHTML(s.publishedBookId)}` : ''}</span>
                              <span class="upload-status-pill ${pillClass}">${escapeUploadHTML((s.status || 'Pending').toUpperCase())}</span>
                            </div>
                            <div class="upload-sub-title">${escapeUploadHTML(s.title)}</div>
                            <div class="upload-sub-meta">
                              by <strong>${escapeUploadHTML(s.author)}</strong> • ${escapeUploadHTML(s.genre || s.category || 'General')} • ${escapeUploadHTML(s.published || 'N/A')}<br>
                              Submitted: ${escapeUploadHTML(formatUploadDate(s.submittedAt))}
                            </div>
                            ${
                              s.reviewNote
                                ? `<div class="upload-sub-note"><strong>Developer Note:</strong> ${escapeUploadHTML(s.reviewNote)}</div>`
                                : ''
                            }
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
          }
        </div>
      </div>
    `;
  };

  // Live refresh when developer approves/rejects in another tab
  window.addEventListener('storage', (e) => {
    if (
      e.key === SUBMISSIONS_STORAGE_KEY &&
      typeof currentView !== 'undefined' &&
      currentView === 'upload'
    ) {
      window.renderUploadBookPortal();
    }
  });
})();