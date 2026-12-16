// backend/dev-common.js
// Shared utilities for Haraya Aklatan Backend Manager:
// escaping, timestamps, author bio/era/featured storage, and JSON/CSV backup & restore.
(function () {
  const AUTHOR_PROFILES_KEY = 'haraya_author_profiles_v1';
  const PAYOUT_BATCHES_KEY = 'haraya_uploader_payout_batches_v1';

  window.DEV_COMMON = {
    AUTHOR_PROFILES_KEY,
    PAYOUT_BATCHES_KEY,

    escHTML(str) {
      const div = document.createElement('div');
      div.textContent = String(str === undefined || str === null ? '' : str);
      return div.innerHTML;
    },

    escAttr(str) {
      return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&' + 'amp;')
        .replace(/"/g, '&' + 'quot;')
        .replace(/'/g, '&' + '#39;')
        .replace(/</g, '&' + 'lt;')
        .replace(/>/g, '&' + 'gt;');
    },

    formatDateTime(ts) {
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
    },

    readJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed !== null && parsed !== undefined ? parsed : fallback;
      } catch (e) {
        return fallback;
      }
    },

    writeJSON(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },

    getAuthorProfilesMap() {
      const map = window.DEV_COMMON.readJSON(AUTHOR_PROFILES_KEY, {});
      return map && typeof map === 'object' ? map : {};
    },

    saveAuthorProfile(authorKey, profileData) {
      const key = String(authorKey || '').trim().toLowerCase();
      if (!key) return;
      const map = window.DEV_COMMON.getAuthorProfilesMap();
      map[key] = {
        ...(map[key] || {}),
        ...profileData,
        updatedAt: Date.now()
      };
      window.DEV_COMMON.writeJSON(AUTHOR_PROFILES_KEY, map);
    },

    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    toCSV(rows) {
      if (!Array.isArray(rows) || rows.length === 0) return '';
      const headers = Array.from(
        rows.reduce((set, r) => {
          Object.keys(r || {}).forEach((k) => set.add(k));
          return set;
        }, new Set())
      );
      const cell = (v) => {
        const s =
          v === null || v === undefined
            ? ''
            : typeof v === 'object'
            ? JSON.stringify(v)
            : String(v);
        return `"${s.replace(/"/g, '""')}"`;
      };
      return [
        headers.map(cell).join(','),
        ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))
      ].join('\n');
    },

    exportSystemJSON() {
      const snapshot = {
        exportedAt: new Date().toISOString(),
        app: 'Haraya Aklatan Collection',
        catalog:
          window.DEV_COMMON.readJSON('haraya_catalog_data', null) ||
          window.DEV_COMMON.readJSON('haraya_books', []),
        orders:
          window.DEV_COMMON.readJSON('haraya_orders_data', null) ||
          window.DEV_COMMON.readJSON('haraya_orders', []),
        submissions: window.DEV_COMMON.readJSON('haraya_book_submissions', []),
        reviews: window.DEV_COMMON.readJSON('haraya_book_reviews_v1', {}),
        incidents: window.DEV_COMMON.readJSON('haraya_incident_reports_v1', []),
        templates: window.DEV_COMMON.readJSON('haraya_notification_templates_v1', {}),
        customTemplates: window.DEV_COMMON.readJSON(
          'haraya_custom_notification_templates_v1',
          []
        ),
        authorProfiles: window.DEV_COMMON.getAuthorProfilesMap(),
        payoutBatches: window.DEV_COMMON.readJSON(PAYOUT_BATCHES_KEY, {})
      };
      const stamp = new Date().toISOString().slice(0, 10);
      window.DEV_COMMON.downloadFile(
        `haraya-aklatan-backup-${stamp}.json`,
        JSON.stringify(snapshot, null, 2),
        'application/json'
      );
    },

    exportDatasetCSV(datasetKey) {
      const stamp = new Date().toISOString().slice(0, 10);
      if (datasetKey === 'books' && typeof window.getAllBackendBooks === 'function') {
        const rows = window.getAllBackendBooks().map((b) => ({
          bookId: b.bookId || b.id,
          title: b.title,
          author: b.author,
          genre: b.genre || b.category || '',
          published: b.published || '',
          mature: Boolean(b.mature),
          available: b.available !== false
        }));
        window.DEV_COMMON.downloadFile(
          `haraya-books-${stamp}.csv`,
          window.DEV_COMMON.toCSV(rows),
          'text/csv;charset=utf-8;'
        );
        return;
      }
      if (datasetKey === 'orders' && typeof window.getAllSystemOrders === 'function') {
        window.DEV_COMMON.downloadFile(
          `haraya-orders-${stamp}.csv`,
          window.DEV_COMMON.toCSV(window.getAllSystemOrders()),
          'text/csv;charset=utf-8;'
        );
        return;
      }
      if (datasetKey === 'reviews' && typeof window.getAllCustomerBookFeedback === 'function') {
        window.DEV_COMMON.downloadFile(
          `haraya-reviews-${stamp}.csv`,
          window.DEV_COMMON.toCSV(window.getAllCustomerBookFeedback()),
          'text/csv;charset=utf-8;'
        );
        return;
      }
      if (datasetKey === 'templates' && typeof window.getAllNotificationTemplates === 'function') {
        window.DEV_COMMON.downloadFile(
          `haraya-templates-${stamp}.csv`,
          window.DEV_COMMON.toCSV(window.getAllNotificationTemplates()),
          'text/csv;charset=utf-8;'
        );
      }
    },

    async importSystemJSONFile(file) {
      if (!file) return { ok: false, message: 'No file selected.' };
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object') {
          return { ok: false, message: 'Invalid backup JSON structure.' };
        }

        // Support Export Backup (data.catalog), database.json (data.books), or a raw array of books
        const incomingBooks = Array.isArray(data)
          ? data
          : Array.isArray(data.catalog)
          ? data.catalog
          : Array.isArray(data.books)
          ? data.books
          : null;

        let booksImportedCount = 0;
        let serverSynced = true;

        if (Array.isArray(incomingBooks)) {
          booksImportedCount = incomingBooks.length;
          window.DEV_COMMON.writeJSON('haraya_catalog_data', incomingBooks);
          window.DEV_COMMON.writeJSON('haraya_books', incomingBooks);
          window._HARAYA_MEMORY_CATALOG = incomingBooks;

          if (typeof window.saveCatalog === 'function') {
            serverSynced = await window.saveCatalog(incomingBooks);
          }
          if (typeof window.syncAndPruneAuthorsDirectory === 'function') {
            window.syncAndPruneAuthorsDirectory(incomingBooks);
          }
        }

        if (Array.isArray(data.orders)) {
          window.DEV_COMMON.writeJSON('haraya_orders_data', data.orders);
          window.DEV_COMMON.writeJSON('haraya_orders', data.orders);
          if (typeof window.saveOrders === 'function') await window.saveOrders(data.orders);
        }
        if (Array.isArray(data.submissions)) {
          window.DEV_COMMON.writeJSON('haraya_book_submissions_v1', data.submissions);
          window.DEV_COMMON.writeJSON('haraya_book_submissions', data.submissions);
          if (typeof window.saveBookSubmissions === 'function') {
            await window.saveBookSubmissions(data.submissions);
          }
        }
        if (data.reviews && typeof data.reviews === 'object') {
          window.DEV_COMMON.writeJSON('haraya_book_reviews_v1', data.reviews);
          if (typeof window.saveReviews === 'function') await window.saveReviews(data.reviews);
        }
        if (Array.isArray(data.incidents)) {
          window.DEV_COMMON.writeJSON('haraya_incident_reports_v1', data.incidents);
          if (typeof window.saveIncidents === 'function') await window.saveIncidents(data.incidents);
        }
        if (data.templates && typeof data.templates === 'object') {
          window.DEV_COMMON.writeJSON('haraya_notification_templates_v1', data.templates);
        }
        if (Array.isArray(data.customTemplates)) {
          window.DEV_COMMON.writeJSON(
            'haraya_custom_notification_templates_v1',
            data.customTemplates
          );
        }
        if (data.authorProfiles && typeof data.authorProfiles === 'object') {
          window.DEV_COMMON.writeJSON(AUTHOR_PROFILES_KEY, data.authorProfiles);
          if (typeof window.saveAuthorProfiles === 'function') {
            await window.saveAuthorProfiles(data.authorProfiles);
          }
        }
        if (data.payoutBatches && typeof data.payoutBatches === 'object') {
          window.DEV_COMMON.writeJSON(PAYOUT_BATCHES_KEY, data.payoutBatches);
          if (typeof window.savePayoutBatches === 'function') {
            await window.savePayoutBatches(data.payoutBatches);
          }
        }

        if (booksImportedCount === 0) {
          return {
            ok: false,
            message:
              'Import finished, but this JSON file contains 0 books (no "catalog" or "books" entries found).'
          };
        }

        if (!serverSynced) {
          return {
            ok: false,
            message: `Loaded ${booksImportedCount} book(s) locally, but failed to sync to the server. Wait for Render to wake up and try importing again.`
          };
        }

        return {
          ok: true,
          message: `Backup restored successfully (${booksImportedCount} book${booksImportedCount === 1 ? '' : 's'} imported and synced).`
        };
      } catch (err) {
        return { ok: false, message: 'Failed to parse JSON backup file.' };
      }
    }
  };
})();
