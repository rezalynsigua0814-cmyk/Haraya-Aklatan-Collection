// backend/overview.js
// Summary KPIs (accurate Total Revenue: 100% Dev Books + 10% Customer Books),
// top-rented titles, JSON backup/import, and CSV preview + UTF-8 BOM export controls
// (Book Collection, Order, Book Feedback, Incident Report, Author Directory).
(function () {
  const STANDARD_DURATIONS = [
    '7 Days',
    '15 Days',
    '30 Days',
    '60 Days',
    '90 Days'
  ];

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
      .ov-preview-table th.ov-col-wide,
      .ov-preview-table td.ov-col-wide {
        min-width: 195px;
        white-space: nowrap;
      }
      .ov-preview-table th.ov-col-compact {
        max-width: 125px;
        width: 120px;
        white-space: normal;
        line-height: 1.25;
        vertical-align: middle;
        padding: 8px 8px;
      }
      .ov-preview-table th.ov-col-tier {
        max-width: 82px;
        width: 82px;
        white-space: normal;
        line-height: 1.25;
        text-align: center;
        vertical-align: middle;
        padding: 8px 6px;
      }
      .ov-preview-table td.ov-col-tier {
        max-width: 82px;
        width: 82px;
        text-align: center;
        white-space: nowrap;
        padding: 8px 6px;
      }
    `;
    document.head.appendChild(style);
  }

  injectOverviewStyles();

  window.handleOverviewJSONImport = async function (event) {
    const file = event && event.target && event.target.files && event.target.files[0];
    if (!file || !window.DEV_COMMON) return;
    const res = await window.DEV_COMMON.importSystemJSONFile(file);
    alert(res.message);
    if (res.ok && typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    }
    if (event && event.target) {
      event.target.value = '';
    }
  };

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

  function parseTimestampMs(raw) {
    if (raw === undefined || raw === null || raw === '') return null;
    if (typeof raw === 'number') {
      if (!isFinite(raw) || raw <= 0) return null;
      return raw < 1e12 ? raw * 1000 : raw;
    }
    const str = String(raw).trim();
    if (!str) return null;
    if (/^\d+$/.test(str)) {
      const num = Number(str);
      if (!isFinite(num) || num <= 0) return null;
      return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(str);
    return isNaN(parsed) ? null : parsed;
  }

  function formatDateTimeShort(raw) {
    const ms = parseTimestampMs(raw);
    if (ms === null) {
      return raw === undefined || raw === null ? '' : String(raw).trim();
    }
    const d = new Date(ms);
    if (isNaN(d.getTime())) return String(raw).trim();
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  function extractDurationDays(order) {
    const rawDur = order?.durationDays ?? order?.days ?? order?.duration ?? order?.rentalDuration ?? '';
    const match = String(rawDur).match(/(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  }

  function resolveOrderStartAndDue(order) {
    const startCandidates = [
      order.startDateTime,
      order.startDate,
      order.rentedAt,
      order.rentalStart,
      order.createdAt,
      order.orderedAt,
      order.date
    ];
    const dueCandidates = [
      order.dueDateTime,
      order.dueDate,
      order.expiresAt,
      order.expirationDate,
      order.rentalEnd,
      order.endDate
    ];

    let rawStart = '';
    for (const c of startCandidates) {
      if (c !== undefined && c !== null && String(c).trim() !== '') {
        rawStart = c;
        break;
      }
    }

    let rawDue = '';
    for (const c of dueCandidates) {
      if (c !== undefined && c !== null && String(c).trim() !== '') {
        rawDue = c;
        break;
      }
    }

    const startMs = parseTimestampMs(rawStart);
    let dueMs = parseTimestampMs(rawDue);
    const days = extractDurationDays(order);

    if (dueMs === null && startMs !== null && days !== null && days > 0) {
      dueMs = startMs + days * 24 * 60 * 60 * 1000;
    }

    const formattedStart = startMs !== null ? formatDateTimeShort(startMs) : (rawStart ? String(rawStart).trim() : '');
    const formattedDue = dueMs !== null ? formatDateTimeShort(dueMs) : (rawDue ? String(rawDue).trim() : '');

    return {
      startDateTime: formattedStart,
      dueDateTime: formattedDue
    };
  }

  function normalizeDurationLabel(rawDur) {
    if (rawDur === undefined || rawDur === null) return '';
    const trimmed = String(rawDur).trim();
    if (!trimmed) return '';
    const numMatch = trimmed.match(/(\d+)\s*(?:days?|d)?/i);
    if (numMatch) {
      return `${parseInt(numMatch[1], 10)} Days`;
    }
    return trimmed;
  }

  function extractPublishedYear(book) {
    if (!book || typeof book !== 'object') return '';
    const nestedObjs = [book.details, book.metadata, book.meta, book.info].filter(
      (o) => o && typeof o === 'object'
    );
    const candidates = [
      book.published,
      book.publishedYear,
      book.published_year,
      book.yearPublished,
      book.year,
      book.publicationYear,
      book.publication_year,
      book.pubYear,
      book.releaseYear,
      book.release_year,
      book.copyrightYear,
      book.datePublished,
      ...nestedObjs.flatMap((n) => [
        n.published,
        n.publishedYear,
        n.published_year,
        n.yearPublished,
        n.year,
        n.publicationYear,
        n.pubYear,
        n.releaseYear,
        n.datePublished
      ])
    ];
    for (const c of candidates) {
      if (c === undefined || c === null) continue;
      const str = String(c).trim();
      if (!str || /^n\/a$/i.test(str)) continue;
      const yrMatch = str.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
      if (yrMatch) return yrMatch[1];
      return str;
    }
    return '';
  }

  function extractBookDurationPrices(book) {
    const priceByDuration = new Map();
    const discoveredDurations = [];

    function setDurationPrice(durRaw, amtRaw) {
      const durLabel = normalizeDurationLabel(durRaw);
      const amtNum = parseNumericAmount(amtRaw);
      if (!durLabel || amtNum === null) return;
      if (!priceByDuration.has(durLabel)) {
        discoveredDurations.push(durLabel);
      }
      priceByDuration.set(durLabel, amtNum);
    }

    if (book && typeof book === 'object') {
      const containerKeys = [
        'rentalTiers',
        'tiers',
        'tierPrices',
        'prices',
        'rentalPrices',
        'durationPrices',
        'durations',
        'rates',
        'rentalRates',
        'pricing'
      ];

      containerKeys.forEach((key) => {
        const container = book[key];
        if (!container) return;

        if (Array.isArray(container)) {
          container.forEach((entry) => {
            if (!entry) return;
            if (typeof entry === 'object') {
              const d = entry.duration ?? entry.label ?? entry.days ?? entry.tier ?? entry.name;
              const p = entry.price ?? entry.amount ?? entry.rate ?? entry.cost ?? entry.value;
              setDurationPrice(d, p);
            }
          });
        } else if (typeof container === 'object') {
          Object.entries(container).forEach(([k, v]) => {
            if (v && typeof v === 'object') {
              const d = v.duration ?? v.label ?? v.days ?? k;
              const p = v.price ?? v.amount ?? v.rate ?? v.cost ?? v.value;
              setDurationPrice(d, p);
            } else {
              setDurationPrice(k, v);
            }
          });
        }
      });

      Object.entries(book).forEach(([k, v]) => {
        const m = k.match(/^(?:price|rate|amount|cost)[_\-\s]*(\d+)[_\-\s]*(?:days?|d)?$/i);
        if (m) {
          setDurationPrice(`${m[1]} Days`, v);
        }
      });

      const baseAmount = parseNumericAmount(
        book.price ?? book.rentalPrice ?? book.rate ?? book.amount
      );
      const activeDuration =
        normalizeDurationLabel(book.duration ?? book.rentalDuration ?? book.selectedDuration) ||
        discoveredDurations[0] ||
        '7 Days';

      if (baseAmount !== null && !priceByDuration.has(activeDuration)) {
        priceByDuration.set(activeDuration, baseAmount);
        if (!discoveredDurations.includes(activeDuration)) {
          discoveredDurations.push(activeDuration);
        }
      }
    }

    return {
      priceByDuration,
      discoveredDurations
    };
  }

  function formatPreviewHeaderSpec(headerText, escHTML) {
    const raw = String(headerText || '');
    const tierMatch = raw.match(/^Price\s*\((.+)\)$/i);
    if (tierMatch) {
      return {
        kind: 'tier',
        html: `Price<br>(${tierMatch[1].toLowerCase()})`
      };
    }

    const splitMap = {
      Reported_By_Name: 'Reported_By<br>Name',
      Reported_By_Username: 'Reported_By<br>Username',
      Reported_By_Customer_ID: 'Reported_By<br>Customer_ID',
      Feedback_Comment: 'Feedback_<br>Comment',
      Start_Date_Time: 'Start_Date_<br>Time',
      Due_Date_Time: 'Due_Date_<br>Time',
      Total_Revenue: 'Total_<br>Revenue',
      Published_Year: 'Published_<br>Year',
      Target_Audience: 'Target_<br>Audience',
      Customer_ID: 'Customer_<br>ID',
      Customer_Name: 'Customer_<br>Name',
      Author_ID: 'Author_<br>ID',
      Author_Name: 'Author_<br>Name',
      Number_of_Books: 'Number_of_<br>Books'
    };

    if (splitMap[raw]) {
      return {
        kind: 'compact',
        html: splitMap[raw]
      };
    }

    if (raw.length >= 13 && raw.includes('_')) {
      const lastUnderscore = raw.lastIndexOf('_');
      if (lastUnderscore > 2 && lastUnderscore < raw.length - 1) {
        const line1 = escHTML(raw.slice(0, lastUnderscore + 1));
        const line2 = escHTML(raw.slice(lastUnderscore + 1));
        return {
          kind: 'compact',
          html: `${line1}<br>${line2}`
        };
      }
    }

    return {
      kind: 'normal',
      html: escHTML(raw)
    };
  }

  // 1. Book Collection -> books.csv (uses live synced catalog; only Available books)
  function buildBooksCSVData() {
    const liveBooks =
      typeof window.getAllBackendBooks === 'function'
        ? window.getAllBackendBooks()
        : typeof window.getCatalog === 'function'
          ? window.getCatalog()
          : safeParseJSON('haraya_catalog_data', null) || safeParseJSON('haraya_books', []);

    const books = (Array.isArray(liveBooks) ? liveBooks : []).filter(
      (b) => b && b.available !== false && !b.logicallyDeleted
    );

    const bookEntries = books.map((b) => ({
      book: b,
      pubYear: extractPublishedYear(b),
      ...extractBookDurationPrices(b)
    }));

    const extraDurations = [];
    bookEntries.forEach((entry) => {
      entry.discoveredDurations.forEach((d) => {
        if (d !== '3 Days' && !STANDARD_DURATIONS.includes(d) && !extraDurations.includes(d)) {
          extraDurations.push(d);
        }
      });
    });

    const allDurationCols = [...STANDARD_DURATIONS, ...extraDurations];
    const durationPriceHeaders = allDurationCols.map((d) => `Price (${d})`);

    const headers = [
      'Book_ID',
      'Book_Title',
      'Genre',
      'Author',
      'Published_Year',
      ...durationPriceHeaders,
      'Target_Audience'
    ];

    const rows = bookEntries.map(({ book: b, pubYear, priceByDuration }) => {
      const perDurationCells = allDurationCols.map((dur) => {
        if (priceByDuration.has(dur)) {
          return `₱${priceByDuration.get(dur).toFixed(2)}`;
        }
        return '—';
      });

      return [
        b.bookId || b.id || '',
        b.title || b.bookTitle || '',
        b.genre || b.category || '',
        b.author || b.authorName || '',
        pubYear,
        ...perDurationCells,
        b.mature ? '18+' : (b.targetAudience || b.ageRating || 'ALL AGE')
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
      const { startDateTime, dueDateTime } = resolveOrderStartAndDue(o);
      const rawDur = o.duration || o.rentalDuration || (o.durationDays ? `${o.durationDays} Days` : '');
      return [
        o.orderId || o.id || '',
        o.customerId || o.userId || '',
        o.customerName || o.fullName || o.username || '',
        o.bookId || '',
        o.bookTitle || o.title || '',
        rawDur,
        startDateTime,
        dueDateTime,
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

  function collectAllFeedbackRecords() {
    const fnNames = [
      'getAllCustomerBookFeedback',
      'getAllBookFeedback',
      'getAllSystemFeedback',
      'getAllFeedback',
      'getAllBookReviews',
      'getAllReviews'
    ];
    for (const fn of fnNames) {
      if (typeof window[fn] === 'function') {
        try {
          const res = window[fn]();
          if (Array.isArray(res) && res.length > 0) return res;
        } catch (e) {
          // ignore and fall back to storage
        }
      }
    }

    const liveBooks =
      typeof window.getAllBackendBooks === 'function'
        ? window.getAllBackendBooks()
        : typeof window.getCatalog === 'function'
          ? window.getCatalog()
          : safeParseJSON('haraya_catalog_data', null) || safeParseJSON('haraya_books', []);
    const books = Array.isArray(liveBooks) ? liveBooks : [];

    const titleByBookId = new Map();
    books.forEach((b) => {
      const bid = String(b.bookId || b.id || '').trim();
      const btitle = String(b.title || b.bookTitle || '').trim();
      if (bid && btitle) titleByBookId.set(bid, btitle);
    });

    const collected = [];
    const seen = new Set();

    function pushItem(item, fallbackBookId, fallbackBookTitle) {
      if (!item || typeof item !== 'object') return;
      const entry = {
        ...item,
        bookId: item.bookId || fallbackBookId || '',
        bookTitle:
          item.bookTitle ||
          item.book ||
          fallbackBookTitle ||
          titleByBookId.get(String(item.bookId || fallbackBookId || '')) ||
          ''
      };
      const sig = JSON.stringify([
        entry.id || entry.reviewId || entry.feedbackId || '',
        entry.bookId,
        entry.bookTitle,
        entry.customerId || entry.userId || entry.username || entry.customerName || entry.customer || '',
        entry.rating ?? entry.stars ?? '',
        entry.comment ?? entry.feedback ?? entry.text ?? '',
        entry.date ?? entry.createdAt ?? entry.timestamp ?? ''
      ]);
      if (!seen.has(sig)) {
        seen.add(sig);
        collected.push(entry);
      }
    }

    const staticKeys = [
      'haraya_book_reviews_v1',
      'haraya_book_feedback',
      'haraya_book_reviews',
      'haraya_feedback',
      'haraya_reviews',
      'haraya_feedback_data',
      'haraya_reviews_data'
    ];
    staticKeys.forEach((k) => {
      const parsed = safeParseJSON(k, null);
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => pushItem(item, '', ''));
      } else if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([mapKey, val]) => {
          if (Array.isArray(val)) {
            val.forEach((item) => pushItem(item, mapKey, ''));
          } else {
            pushItem(val, mapKey, '');
          }
        });
      }
    });

    try {
      Object.keys(localStorage).forEach((key) => {
        if (!/feedback|review/i.test(key)) return;
        if (staticKeys.includes(key)) return;
        const parsed = safeParseJSON(key, null);
        const idMatch = key.match(/(BK-\d+|book_[^_]+|[^_]+)$/i);
        const guessedId = idMatch ? idMatch[1] : '';
        if (Array.isArray(parsed)) {
          parsed.forEach((item) => pushItem(item, guessedId, ''));
        } else if (parsed && typeof parsed === 'object') {
          Object.entries(parsed).forEach(([k2, v2]) => {
            if (Array.isArray(v2)) {
              v2.forEach((item) => pushItem(item, guessedId || k2, ''));
            } else {
              pushItem(v2, guessedId || k2, '');
            }
          });
        }
      });
    } catch (e) {
      // ignore storage scan errors
    }

    return collected;
  }

  // 3. Book Feedback -> reviews.csv (with dedicated Username and Customer_ID columns)
  function buildReviewsCSVData() {
    const reviews = collectAllFeedbackRecords();

    const headers = [
      'Book',
      'Customer',
      'Username',
      'Customer_ID',
      'Rating',
      'Feedback_Comment',
      'Date',
      'Moderation'
    ];

    const rows = reviews.map((r) => {
      const bookTitle = r.bookTitle || r.book || r.bookId || '';
      const bookSub =
        r.bookId && r.bookTitle && String(r.bookId) !== String(r.bookTitle)
          ? `${r.bookTitle} (${r.bookId})`
          : bookTitle;

      const customerName = r.customerName || r.fullName || r.customer || '';
      const rawUsername = r.username || r.userName || r.handle || '';
      const usernameLabel = rawUsername
        ? `@${String(rawUsername).replace(/^@+/, '').trim()}`
        : '';
      const customerIdLabel = r.customerId || r.userId || r.custId || '';

      const rawRating = r.rating ?? r.stars ?? r.score ?? '';
      const ratingNum = parseNumericAmount(rawRating);
      const ratingLabel = ratingNum !== null ? `${ratingNum}/5 Stars` : String(rawRating);

      const commentText =
        r.comment ?? r.feedbackComment ?? r.feedback_comment ?? r.feedback ?? r.review ?? r.text ?? '';

      let moderationLabel = r.moderation || r.moderationStatus || r.status || '';
      if (!moderationLabel) {
        if (r.removedByDev || r.deletedByCustomer || r.removed || r.isRemoved) moderationLabel = 'Removed';
        else if (r.flagged || r.isFlagged) moderationLabel = 'Flagged';
        else moderationLabel = 'Visible';
      }

      return [
        bookSub,
        customerName,
        usernameLabel,
        customerIdLabel,
        ratingLabel,
        commentText,
        formatDateTimeShort(r.date || r.createdAt || r.submittedAt || r.timestamp || ''),
        moderationLabel
      ];
    });

    return { label: 'Review CSV', filename: 'reviews.csv', headers, rows };
  }

  // 4. Incident Report -> incident-reports.csv
  function buildReportsCSVData() {
    const incidents =
      typeof window.getAllIncidentReports === 'function'
        ? window.getAllIncidentReports()
        : safeParseJSON('haraya_incident_reports_v1', []);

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
      formatDateTimeShort(inc.submittedAt || inc.date || inc.createdAt || ''),
      inc.status || 'Open'
    ]);

    return { label: 'Report CSV', filename: 'incident-reports.csv', headers, rows };
  }

  // 5. Author Directory -> authors.csv (uses live synced authors & books)
  function buildAuthorsCSVData() {
    const liveBooks =
      typeof window.getAllBackendBooks === 'function'
        ? window.getAllBackendBooks()
        : typeof window.getCatalog === 'function'
          ? window.getCatalog()
          : safeParseJSON('haraya_catalog_data', null) || safeParseJSON('haraya_books', []);
    const books = Array.isArray(liveBooks) ? liveBooks : [];

    const liveAuthors =
      typeof window.getAllSystemAuthors === 'function'
        ? window.getAllSystemAuthors()
        : safeParseJSON('haraya_authors_data', null) || safeParseJSON('haraya_authors', []);
    const list = Array.isArray(liveAuthors) ? liveAuthors : [];

    const headers = [
      'Author_ID',
      'Author_Name',
      'Number_of_Books'
    ];

    const rows = list.map((a) => {
      const aid = a.authorId || a.id || '';
      const name = a.name || a.fullName || a.authorName || '';
      const count = Array.isArray(a.books)
        ? a.books.length
        : books.filter((b) => {
            if (aid && b.authorId && String(b.authorId) === String(aid)) return true;
            return (
              name &&
              String(b.author || '').trim().toLowerCase() === String(name).trim().toLowerCase()
            );
          }).length;

      return [aid, name, count];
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

    const wideCols = new Set(['Book_Title', 'Author', 'Customer_Name', 'Book', 'Customer']);

    const headHTML = headers
      .map((h) => {
        const spec = formatPreviewHeaderSpec(h, escHTML);
        if (spec.kind === 'tier') {
          return `<th class="ov-col-tier">${spec.html}</th>`;
        }
        if (spec.kind === 'compact') {
          return `<th class="ov-col-compact">${spec.html}</th>`;
        }
        const extraClass = wideCols.has(h) ? ' class="ov-col-wide"' : '';
        return `<th${extraClass}>${spec.html}</th>`;
      })
      .join('');

    const bodyHTML =
      rows.length === 0
        ? `<tr><td colspan="${headers.length}" style="text-align:center; padding:24px; color:var(--text-muted);">No records found in this dataset yet.</td></tr>`
        : rows
            .map((row) => {
              const cells = row
                .map((cell, idx) => {
                  const colName = headers[idx] || '';
                  const isTier = /^Price\s*\(.+\)$/i.test(colName);
                  const isWide = wideCols.has(colName);
                  const cls = isTier
                    ? ' class="ov-col-tier"'
                    : isWide
                      ? ' class="ov-col-wide"'
                      : '';
                  return `<td${cls}>${escHTML(cell ?? '')}</td>`;
                })
                .join('');
              return `<tr>${cells}</tr>`;
            })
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
        <table class="dev-table ov-preview-table">
          <thead>
            <tr>${headHTML}</tr>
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

    const pendingSubs =
      typeof window.getPendingBookSubmissionsCount === 'function'
        ? window.getPendingBookSubmissionsCount()
        : 0;
    const openIncidents =
      typeof window.getOpenIncidentReportsCount === 'function'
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
          <div class="dev-toolbar-actions">
            <button type="button" class="dev-btn primary" onclick="DEV_COMMON.exportSystemJSON()">Export Backup (JSON)</button>
            <button type="button" class="dev-btn" onclick="document.getElementById('ov-import-json-input').click()">Import JSON</button>
            <input type="file" id="ov-import-json-input" accept="application/json,.json" style="display:none;" onchange="handleOverviewJSONImport(event)">
          </div>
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
