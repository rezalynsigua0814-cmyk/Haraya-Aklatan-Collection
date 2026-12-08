// backend/overview.js
// Summary KPIs (accurate Total Revenue: 100% Dev Books + 10% Customer Books),
// top-rented titles, and CSV preview + UTF-8 BOM export controls
// (Book Collection, Order, Book Feedback, Incident Report, Author Directory).
(function () {
  function injectOverviewStyles() {
    if (document.getElementById('backend-overview-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-overview-styles';
    style.textContent = `
      .ov-kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(205px, 1fr));
        gap: 14px;
        margin-bottom: 22px;
      }
      .ov-kpi-card {
        background: rgba(20, 16, 13, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 15px 17px;
      }
      .ov-kpi-label {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-muted);
        font-weight: 700;
        margin-bottom: 6px;
      }
      .ov-kpi-value {
        font-size: 1.45rem;
        font-weight: 700;
        color: var(--text-cream);
        line-height: 1.2;
      }
      .ov-kpi-sub {
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-top: 6px;
        line-height: 1.45;
      }
      .ov-split-grid {
        display: grid;
        grid-template-columns: 1.25fr 0.95fr;
        gap: 18px;
        align-items: start;
      }
      @media (max-width: 900px) {
        .ov-split-grid {
          grid-template-columns: 1fr;
        }
      }
      .ov-subpanel {
        background: rgba(18, 14, 11, 0.94);
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-radius: 10px;
        padding: 16px 18px;
      }
      .ov-subpanel-title {
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 12px;
      }
      .ov-bar-row {
        margin-bottom: 11px;
      }
      .ov-bar-head {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        font-size: 0.8rem;
        margin-bottom: 4px;
      }
      .ov-bar-track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: rgba(38, 29, 23, 0.95);
        overflow: hidden;
      }
      .ov-bar-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, var(--border-brown), #d99b52);
      }
      .ov-export-stack {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .ov-export-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px;
        background: rgba(24, 19, 16, 0.92);
        border: 1px solid rgba(140, 98, 57, 0.4);
        border-radius: 8px;
        flex-wrap: wrap;
      }
      .ov-export-label {
        font-size: 0.82rem;
        font-weight: 700;
        color: var(--text-cream);
      }
      .ov-export-btns {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ov-preview-meta {
        font-size: 0.78rem;
        color: var(--text-muted);
        margin-bottom: 12px;
      }
      .ov-preview-table-wrap {
        width: 100%;
        max-height: 55vh;
        overflow: auto;
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 8px;
        margin-bottom: 14px;
      }
    `;
    document.head.appendChild(style);
  }

  injectOverviewStyles();

  function safeParseJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function escapeCSVCell(val) {
    const str = String(val === undefined || val === null ? '' : val);
    return '"' + str.replace(/"/g, '""') + '"';
  }

  function downloadCSVFile(filename, headers, rows) {
    const csvLines = [
      headers.map(escapeCSVCell).join(','),
      ...rows.map((r) => r.map(escapeCSVCell).join(','))
    ];
    // Prepend UTF-8 BOM (\uFEFF) so Excel preserves ₱ and accented letters cleanly
    const csvWithBOM = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function parseNumericAmount(val) {
    if (typeof val === 'number') return isFinite(val) ? val : null;
    if (val === undefined || val === null) return null;
    const cleaned = String(val).replace(/[^0-9.-]+/g, '');
    if (!cleaned) return null;
    const num = Number(cleaned);
    return isFinite(num) ? num : null;
  }

  function extractBookDurationAndPrice(book) {
    const tiers = book && book.rentalTiers;
    let duration = book.duration || book.rentalDuration || '7 Days';
    let priceNum = null;

    const directCandidates = [
      book.price,
      book.rentalPrice,
      book.rate,
      book.amount
    ];
    for (const cand of directCandidates) {
      const parsed = parseNumericAmount(cand);
      if (parsed !== null) {
        priceNum = parsed;
        break;
      }
    }

    if (Array.isArray(tiers) && tiers.length > 0) {
      const first = tiers[0];
      if (first && typeof first === 'object') {
        duration = first.duration || first.label || first.days || duration;
        if (priceNum === null) {
          priceNum = parseNumericAmount(first.price ?? first.amount ?? first.rate);
        }
      } else if (priceNum === null) {
        priceNum = parseNumericAmount(first);
      }
    } else if (tiers && typeof tiers === 'object') {
      const entries = Object.entries(tiers);
      if (entries.length > 0) {
        const [tierKey, tierVal] = entries[0];
        if (!book.duration) duration = tierKey;
        if (priceNum === null) {
          if (tierVal && typeof tierVal === 'object') {
            priceNum = parseNumericAmount(tierVal.price ?? tierVal.amount ?? tierVal.rate);
          } else {
            priceNum = parseNumericAmount(tierVal);
          }
        }
      }
    }

    if (priceNum === null) priceNum = 0;

    const formattedDuration =
      /day/i.test(String(duration)) || !String(duration).trim()
        ? String(duration || '7 Days').trim()
        : `${String(duration).trim()} Days`;

    return {
      duration: formattedDuration,
      priceFormatted: `₱${priceNum.toFixed(2)}`
    };
  }

  // 1. Book Collection -> books.csv
  function buildBooksCSVData() {
    const booksRaw = safeParseJSON('haraya_catalog_data', null);
    const booksAlt = safeParseJSON('haraya_books', []);
    const books =
      Array.isArray(booksRaw) && booksRaw.length
        ? booksRaw
        : Array.isArray(booksAlt)
          ? booksAlt
          : [];

    const headers = [
      'Book_ID',
      'Book_Title',
      'Genre',
      'Author',
      'Author_ID',
      'Published_Year',
      'Duration',
      'Price',
      'Target_Audience'
    ];

    const rows = books.map((b) => {
      const { duration, priceFormatted } = extractBookDurationAndPrice(b);
      return [
        b.bookId || b.id || '',
        b.title || b.bookTitle || '',
        b.genre || b.category || '',
        b.author || b.authorName || '',
        b.authorId || '',
        b.publishedYear || b.year || b.publicationYear || '',
        duration,
        priceFormatted,
        b.targetAudience || b.ageRating || 'ALL AGE'
      ];
    });

    return { label: 'Book CSV', filename: 'books.csv', headers, rows };
  }

  // 2. Order -> orders.csv
  function buildOrdersCSVData() {
    const orders =
      typeof window.getAllSystemOrders === 'function'
        ? window.getAllSystemOrders()
        : safeParseJSON('haraya_orders_data', []);
    const grossRentals = orders.reduce((s, o) => s + (parseNumericAmount(o.totalAmount ?? o.amount) || 0), 0);
    const devBookRev = orders
      .filter((o) => !o.isCustomerUploaded)
      .reduce((s, o) => s + (parseNumericAmount(o.websiteRevenue) || 0), 0);
    const custBookDevShare = orders
      .filter((o) => o.isCustomerUploaded)
      .reduce((s, o) => s + (parseNumericAmount(o.websiteRevenue) || 0), 0);
    const totalRevenue = devBookRev + custBookDevShare;

    const headers = [
      'Order_ID',
      'Customer_ID',
      'Customer_Name',
      'Book_ID',
      'Book_Title',
      'Duration',
      'Start_Date_Time',
      'Due_Date_Time',
      'Amount',
      'Status',
      'Total_Revenue'
    ];

    const rows = orders.map((o) => {
      const amt = parseNumericAmount(o.totalAmount ?? o.amount) ?? 0;
      const startDt = o.startDateTime || o.rentedAt || o.startDate || o.createdAt || '';
      const dueDt = o.dueDateTime || o.expiresAt || o.dueDate || '';
      return [
        o.orderId || o.id || '',
        o.customerId || o.userId || '',
        o.customerName || o.fullName || o.username || '',
        o.bookId || '',
        o.bookTitle || o.title || '',
        o.duration || o.rentalDuration || '',
        startDt,
        dueDt,
        `₱${amt.toFixed(2)}`,
        String(o.status || '').toUpperCase(),
        `₱${totalRevenue.toFixed(2)}`
      ];
    });

    if (rows.length === 0) {
      rows.push(['', '', '', '', '', '', '', '', '₱0.00', '', `₱${grossRentals.toFixed(2)}`]);
    }

    return { label: 'Order CSV', filename: 'orders.csv', headers, rows };
  }

  // 3. Book Feedback -> reviews.csv
  function buildReviewsCSVData() {
    const reviewsRaw = safeParseJSON('haraya_book_feedback', null);
    const reviewsAlt = safeParseJSON('haraya_book_reviews', []);
    const reviews =
      Array.isArray(reviewsRaw) && reviewsRaw.length
        ? reviewsRaw
        : Array.isArray(reviewsAlt)
          ? reviewsAlt
          : [];

    const headers = [
      'Book',
      'Customer',
      'Rating',
      'Feedback_Comment',
      'Date',
      'Moderation'
    ];

    const rows = reviews.map((r) => [
      r.bookTitle || r.book || r.bookId || '',
      r.customerName || r.customer || r.username || r.customerId || '',
      r.rating || r.stars || '',
      r.comment || r.feedback || r.text || '',
      r.date || r.createdAt || '',
      r.moderation || r.status || 'Visible'
    ]);

    return { label: 'Review CSV', filename: 'reviews.csv', headers, rows };
  }

  // 4. Incident Report -> incident-reports.csv
  function buildReportsCSVData() {
    const incidents =
      typeof window.getAllIncidentReports === 'function'
        ? window.getAllIncidentReports()
        : safeParseJSON('haraya_incident_reports', []);

    const headers = [
      'Report_ID',
      'Reported_By_Name',
      'Reported_By_Username',
      'Reported_By_Customer_ID',
      'Category',
      'Subject',
      'Description',
      'Date',
      'Status'
    ];

    const rows = incidents.map((inc) => [
      inc.reportId || inc.id || '',
      inc.reportedByName || inc.fullName || inc.customerName || '',
      inc.reportedByUsername || inc.username || '',
      inc.reportedByCustomerId || inc.customerId || '',
      inc.category || '',
      inc.subject || '',
      inc.description || inc.details || '',
      inc.date || inc.createdAt || '',
      inc.status || 'Open'
    ]);

    return { label: 'Report CSV', filename: 'incident-reports.csv', headers, rows };
  }

  // 5. Author Directory -> authors.csv (only Author_ID, Author_Name, Number_of_Books)
  function buildAuthorsCSVData() {
    const authorsRaw = safeParseJSON('haraya_authors', null);
    const authorsAlt = safeParseJSON('haraya_authors_data', []);
    const booksRaw = safeParseJSON('haraya_catalog_data', null);
    const booksAlt = safeParseJSON('haraya_books', []);
    const books =
      Array.isArray(booksRaw) && booksRaw.length
        ? booksRaw
        : Array.isArray(booksAlt)
          ? booksAlt
          : [];

    const list =
      Array.isArray(authorsRaw) && authorsRaw.length
        ? authorsRaw
        : Array.isArray(authorsAlt)
          ? authorsAlt
          : [];

    const headers = [
      'Author_ID',
      'Author_Name',
      'Number_of_Books'
    ];

    const rows = list.map((a) => {
      const aid = a.authorId || a.id || '';
      const name = a.name || a.authorName || '';

      const count = books.filter((b) => {
        if (aid && b.authorId && String(b.authorId) === String(aid)) return true;
        return name && String(b.author || '').trim().toLowerCase() === String(name).trim().toLowerCase();
      }).length;

      return [
        aid,
        name,
        count
      ];
    });

    return { filename: 'authors.csv', label: 'Author CSV', headers, rows };
  }

  function getCSVDatasetBuilder(dataset) {
    const key = String(dataset || '').toLowerCase();
    const datasetMap = {
      books: buildBooksCSVData,
      orders: buildOrdersCSVData,
      reviews: buildReviewsCSVData,
      reports: buildReportsCSVData,
      incidents: buildReportsCSVData,
      authors: buildAuthorsCSVData
    };
    return datasetMap[key] || null;
  }

  window.previewOverviewCSV = function (dataset) {
    if (!window.DEV_COMMON || typeof window.openDevModal !== 'function') return;
    const builder = getCSVDatasetBuilder(dataset);
    if (!builder) return;

    const { escHTML } = window.DEV_COMMON;
    const { label, filename, headers, rows } = builder();
    const safeKey = String(dataset || '').replace(/[^a-zA-Z0-9_-]/g, '');

    const bodyHTML =
      rows.length === 0
        ? `<tr><td colspan="${headers.length}" style="text-align:center; padding:24px; color:var(--text-muted);">No records found in this dataset yet.</td></tr>`
        : rows
            .map(
              (row) =>
                `<tr>${row.map((cell) => `<td>${escHTML(cell ?? '')}</td>`).join('')}</tr>`
            )
            .join('');

    window.openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">${escHTML(label)} Preview</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <div class="ov-preview-meta">
        File: <strong style="color:var(--text-cream);">${escHTML(filename)}</strong> •
        ${rows.length} row${rows.length === 1 ? '' : 's'} •
        ${headers.length} column${headers.length === 1 ? '' : 's'}
      </div>
      <div class="ov-preview-table-wrap">
        <table class="dev-table">
          <thead>
            <tr>${headers.map((h) => `<th>${escHTML(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${bodyHTML}
          </tbody>
        </table>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button type="button" class="dev-btn" onclick="closeDevModal()">Close Preview</button>
        <button type="button" class="dev-btn primary" onclick="handleOverviewCSVExport('${safeKey}')">Download CSV</button>
      </div>
    `);
  };

  window.handleOverviewCSVExport = function (dataset) {
    const builder = getCSVDatasetBuilder(dataset);
    if (!builder) return;

    const { filename, headers, rows } = builder();
    downloadCSVFile(filename, headers, rows);
  };

  window.renderOverviewSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view || !window.DEV_COMMON) return;
    const { escHTML } = window.DEV_COMMON;

    const orders = typeof window.getAllSystemOrders === 'function' ? window.getAllSystemOrders() : [];
    const activeRentals = orders.filter((o) => String(o.status || '').toUpperCase() === 'ACTIVE').length;
    const expiredRentals = orders.filter((o) => String(o.status || '').toUpperCase() === 'EXPIRED').length;

    const grossRentals = orders.reduce((s, o) => s + (parseNumericAmount(o.totalAmount ?? o.amount) || 0), 0);
    const devBookRevenue = orders
      .filter((o) => !o.isCustomerUploaded)
      .reduce((s, o) => s + (parseNumericAmount(o.websiteRevenue) || 0), 0);
    const custBookDevShare = orders
      .filter((o) => o.isCustomerUploaded)
      .reduce((s, o) => s + (parseNumericAmount(o.websiteRevenue) || 0), 0);
    const totalRevenue = devBookRevenue + custBookDevShare;
    const uploaderPayouts = orders.reduce((s, o) => s + (parseNumericAmount(o.uploaderPayout) || 0), 0);

    const pendingSubs = typeof window.getPendingBookSubmissionsCount === 'function'
      ? window.getPendingBookSubmissionsCount()
      : 0;
    const openIncidents = typeof window.getOpenIncidentReportsCount === 'function'
      ? window.getOpenIncidentReportsCount()
      : 0;

    const titleMap = new Map();
    orders.forEach((o) => {
      const key = String(o.bookId || o.bookTitle || 'UNKNOWN');
      const prev = titleMap.get(key) || {
        bookId: o.bookId || '',
        title: o.bookTitle || 'Untitled',
        rentals: 0,
        revenue: 0
      };
      prev.rentals += 1;
      prev.revenue += parseNumericAmount(o.totalAmount ?? o.amount) || 0;
      titleMap.set(key, prev);
    });

    const topTitles = Array.from(titleMap.values())
      .sort((a, b) => b.rentals - a.rentals || b.revenue - a.revenue)
      .slice(0, 5);
    const maxRentals = topTitles.length > 0 ? Math.max(1, topTitles[0].rentals) : 1;

    const csvDatasets = [
      { key: 'books', label: 'Book CSV' },
      { key: 'orders', label: 'Order CSV' },
      { key: 'reviews', label: 'Review CSV' },
      { key: 'reports', label: 'Report CSV' },
      { key: 'authors', label: 'Author CSV' }
    ];

    view.innerHTML = `
      <div class="dev-panel">
        <div class="dev-toolbar">
          <div class="dev-panel-title">Dashboard Overview</div>
        </div>

        <div class="ov-kpi-grid">
          <div class="ov-kpi-card">
            <div class="ov-kpi-label">Active vs. Expired Rentals</div>
            <div class="ov-kpi-value">${activeRentals} <span style="font-size:0.95rem; color:var(--text-muted);">/ ${expiredRentals}</span></div>
            <div class="ov-kpi-sub">${orders.length} total recorded rental order${orders.length === 1 ? '' : 's'}</div>
          </div>

          <div class="ov-kpi-card">
            <div class="ov-kpi-label">Total Revenue (Developer)</div>
            <div class="ov-kpi-value" style="color:#7ee276;">₱${totalRevenue.toFixed(2)}</div>
            <div class="ov-kpi-sub">
              Dev Books (100%): <strong style="color:var(--text-cream);">₱${devBookRevenue.toFixed(2)}</strong> •
              Cust Share (10%): <strong style="color:#7ee276;">₱${custBookDevShare.toFixed(2)}</strong>
            </div>
          </div>

          <div class="ov-kpi-card">
            <div class="ov-kpi-label">Gross Rentals & Payouts</div>
            <div class="ov-kpi-value">₱${grossRentals.toFixed(2)}</div>
            <div class="ov-kpi-sub">
              Uploader Payouts (90%): <strong style="color:#f3b169;">₱${uploaderPayouts.toFixed(2)}</strong>
            </div>
          </div>

          <div class="ov-kpi-card">
            <div class="ov-kpi-label">Pending Submissions</div>
            <div class="ov-kpi-value" style="color:${pendingSubs > 0 ? '#f3b169' : 'var(--text-cream)'};">${pendingSubs}</div>
            <div class="ov-kpi-sub">Customer book upload requests awaiting review</div>
          </div>

          <div class="ov-kpi-card">
            <div class="ov-kpi-label">Open Incident Reports</div>
            <div class="ov-kpi-value" style="color:${openIncidents > 0 ? '#ff9c99' : '#7ee276'};">${openIncidents}</div>
            <div class="ov-kpi-sub">Unresolved customer support & incident items</div>
          </div>
        </div>

        <div class="ov-split-grid">
          <div class="ov-subpanel">
            <div class="ov-subpanel-title">Top-Rented Titles</div>
            ${
              topTitles.length === 0
                ? `<p style="color:var(--text-muted); font-size:0.84rem;">No rental activity recorded yet.</p>`
                : topTitles
                    .map((t) => {
                      const pct = Math.round((t.rentals / maxRentals) * 100);
                      return `
                        <div class="ov-bar-row">
                          <div class="ov-bar-head">
                            <span><strong>${escHTML(t.title)}</strong> <span style="font-family:monospace; color:var(--text-muted); font-size:0.74rem;">${escHTML(t.bookId)}</span></span>
                            <span style="white-space:nowrap; color:var(--text-muted);">${t.rentals} rental${t.rentals === 1 ? '' : 's'} • ₱${t.revenue.toFixed(2)}</span>
                          </div>
                          <div class="ov-bar-track">
                            <div class="ov-bar-fill" style="width:${pct}%;"></div>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>

          <div class="ov-subpanel">
            <div class="ov-subpanel-title">Export CSV Datasets</div>
            <p class="settings-card-sub" style="color:var(--text-muted); font-size:0.8rem; margin-bottom:12px;">
              Preview or download CSV tables for Book Collection, Order, Book Feedback, Incident Report, and Author Directory.
            </p>
            <div class="ov-export-stack">
              ${csvDatasets
                .map(
                  (d) => `
                    <div class="ov-export-item">
                      <span class="ov-export-label">${escHTML(d.label)}</span>
                      <div class="ov-export-btns">
                        <button type="button" class="tbl-btn" onclick="previewOverviewCSV('${d.key}')">Preview</button>
                        <button type="button" class="tbl-btn" onclick="handleOverviewCSVExport('${d.key}')">Download</button>
                      </div>
                    </div>
                  `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  };
})();
