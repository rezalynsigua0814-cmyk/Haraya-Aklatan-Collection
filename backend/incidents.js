// backend/incidents.js
// Displays customer-submitted Incident Reports in the Backend Manager with status management
(function () {
  const INCIDENTS_STORAGE_KEY = 'haraya_incident_reports_v1';
  let incidentSearchQuery = '';
  let incidentStatusFilter = 'ALL'; // 'ALL' | 'OPEN' | 'IN_REVIEW' | 'RESOLVED'

  function isIncidentsWiped() {
    try {
      return (
        localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
        Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
      );
    } catch (e) {
      return false;
    }
  }

  (function injectBackendIncidentsStyles() {
    if (document.getElementById('backend-incidents-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-incidents-styles';
    style.textContent = `
      .inc-summary-pills {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .inc-pill {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .inc-pill.open {
        background: rgba(217, 83, 79, 0.16);
        border: 1px solid var(--status-err);
        color: #ff9c99;
      }
      .inc-pill.review {
        background: rgba(217, 130, 43, 0.16);
        border: 1px solid #d9822b;
        color: #f3b169;
      }
      .inc-pill.resolved {
        background: rgba(75, 181, 67, 0.15);
        border: 1px solid var(--status-ok);
        color: #7ee276;
      }
      .inc-filter-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .inc-filter-bar .dev-search-box {
        flex: 1;
        min-width: 240px;
        margin-bottom: 0;
      }
      .inc-desc-snippet {
        font-size: 0.82rem;
        color: var(--text-cream);
        line-height: 1.45;
        max-width: 340px;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .inc-status-select {
        font-family: 'Montserrat', sans-serif;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 5px 8px;
        border-radius: 5px;
        cursor: pointer;
        outline: none;
        background: rgba(24, 20, 17, 0.96);
        border: 1px solid var(--border-brown);
        color: var(--text-cream);
      }
      .inc-status-select:focus {
        border-color: var(--text-cream);
      }
      .inc-modal-card {
        background: rgba(20, 16, 13, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 14px 16px;
        margin-bottom: 14px;
      }
      .inc-modal-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px 14px;
        margin-bottom: 12px;
      }
      @media (max-width: 560px) {
        .inc-modal-grid {
          grid-template-columns: 1fr;
        }
      }
      .inc-modal-field {
        background: rgba(13, 10, 9, 0.85);
        border: 1px solid rgba(140, 98, 57, 0.25);
        border-radius: 6px;
        padding: 8px 11px;
      }
      .inc-modal-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text-muted);
        font-weight: 600;
        margin-bottom: 3px;
      }
      .inc-modal-val {
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--text-cream);
        word-break: break-word;
      }
    `;
    document.head.appendChild(style);
  })();

  function escapeIncHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeIncAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatIncDate(ts) {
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

  function normalizeIncidentStatus(rawStatus) {
    const st = String(rawStatus || 'OPEN').trim().toUpperCase().replace(/\s+/g, '_');
    if (st === 'IN_REVIEW' || st === 'REVIEW' || st === 'PENDING') return 'IN_REVIEW';
    if (st === 'RESOLVED' || st === 'CLOSED' || st === 'DONE') return 'RESOLVED';
    return 'OPEN';
  }

  function getStatusBadgeInfo(statusCode) {
    const norm = normalizeIncidentStatus(statusCode);
    if (norm === 'RESOLVED') {
      return { code: 'RESOLVED', label: 'Resolved', badgeClass: 'ok' };
    }
    if (norm === 'IN_REVIEW') {
      return { code: 'IN_REVIEW', label: 'In Review', badgeClass: 'neutral' };
    }
    return { code: 'OPEN', label: 'Open', badgeClass: 'err' };
  }

  function readLocalIncidentsRaw() {
    if (isIncidentsWiped()) return [];
    try {
      const raw = localStorage.getItem(INCIDENTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function mergeIncidentLists(primaryList, secondaryList) {
    const map = new Map();
    const upsert = (item) => {
      if (!item || typeof item !== 'object') return;
      const key = String(item.reportId || item.id || '').trim().toUpperCase();
      if (!key) return;
      const normalized = {
        ...item,
        status: normalizeIncidentStatus(item.status)
      };
      const prev = map.get(key);
      if (!prev) {
        map.set(key, normalized);
        return;
      }
      const prevTs = Number(prev.updatedAt || prev.submittedAt || 0);
      const nextTs = Number(normalized.updatedAt || normalized.submittedAt || 0);
      map.set(
        key,
        nextTs >= prevTs ? { ...prev, ...normalized } : { ...normalized, ...prev }
      );
    };
    (Array.isArray(secondaryList) ? secondaryList : []).forEach(upsert);
    (Array.isArray(primaryList) ? primaryList : []).forEach(upsert);
    return Array.from(map.values()).sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  }

  window.getAllIncidentReports = function () {
    if (isIncidentsWiped()) return [];
    const fromStore = typeof window.getIncidents === 'function' ? window.getIncidents() : [];
    const fromLocal = readLocalIncidentsRaw();
    return mergeIncidentLists(fromLocal, fromStore);
  };

  window.getOpenIncidentReportsCount = function () {
    if (isIncidentsWiped()) return 0;
    return window.getAllIncidentReports().filter(
      (r) => normalizeIncidentStatus(r && r.status) !== 'RESOLVED'
    ).length;
  };

  function saveAllIncidentReports(list) {
    const cleanList = mergeIncidentLists(list, []);
    if (cleanList.length > 0) {
      try {
        localStorage.removeItem('haraya_wiped_non_catalog_at');
        localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
      } catch (e) {}
    }
    try {
      localStorage.setItem(INCIDENTS_STORAGE_KEY, JSON.stringify(cleanList));
    } catch (e) {}
    if (typeof window.saveIncidents === 'function') {
      Promise.resolve(window.saveIncidents(cleanList)).catch(() => {});
    } else {
      const apiBase = window.HARAYA_API_BASE || '';
      fetch(`${apiBase}/api/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanList)
      }).catch(() => {});
    }
  }

  window.setIncidentStatusFilter = function (val) {
    incidentStatusFilter = val || 'ALL';
    window.renderIncidentsSection();
  };

  window.resetIncidentFilters = function () {
    incidentSearchQuery = '';
    incidentStatusFilter = 'ALL';
    window.renderIncidentsSection();
  };

  window.updateIncidentReportStatus = function (reportId, newStatus) {
    const normStatus = normalizeIncidentStatus(newStatus);
    const reviewer = sessionStorage.getItem('loggedInUser') || '@dev_admin';
    const list = window.getAllIncidentReports();
    const updated = list.map((r) => {
      if (!r || String(r.reportId) !== String(reportId)) return r;
      return {
        ...r,
        status: normStatus,
        updatedAt: Date.now(),
        reviewedBy: reviewer
      };
    });
    saveAllIncidentReports(updated);
    if (typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    } else {
      window.renderIncidentsSection();
    }
  };

  window.openIncidentDetailModal = function (reportId) {
    const rep = window
      .getAllIncidentReports()
      .find((r) => String(r.reportId) === String(reportId));
    if (!rep || typeof openDevModal !== 'function') return;
    const stInfo = getStatusBadgeInfo(rep.status);
    const cleanUser = String(rep.username || '').replace(/^@+/, '');

    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">Incident Report (${escapeIncHTML(rep.reportId)})</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <div class="inc-modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
          <strong style="font-size:1.05rem; color:var(--text-cream);">${escapeIncHTML(rep.subject || 'Customer Incident Report')}</strong>
          <span class="status-badge ${stInfo.badgeClass}">${escapeIncHTML(stInfo.label)}</span>
        </div>
        <div class="inc-modal-grid">
          <div class="inc-modal-field">
            <div class="inc-modal-label">Customer</div>
            <div class="inc-modal-val">${escapeIncHTML(rep.customerName || cleanUser || 'Customer')}</div>
          </div>
          <div class="inc-modal-field">
            <div class="inc-modal-label">Username & ID</div>
            <div class="inc-modal-val" style="font-family:monospace;">
              @${escapeIncHTML(cleanUser || 'N/A')} (${escapeIncHTML(rep.customerId || 'N/A')})
            </div>
          </div>
          <div class="inc-modal-field">
            <div class="inc-modal-label">Category</div>
            <div class="inc-modal-val">${escapeIncHTML(rep.category || 'General Issue')}</div>
          </div>
          <div class="inc-modal-field">
            <div class="inc-modal-label">Submitted Date</div>
            <div class="inc-modal-val">${escapeIncHTML(formatIncDate(rep.submittedAt))}</div>
          </div>
        </div>
        <div class="inc-modal-field" style="margin-bottom:12px;">
          <div class="inc-modal-label">Incident Details</div>
          <div style="font-size:0.86rem; color:var(--text-cream); line-height:1.6; white-space:pre-wrap; margin-top:4px;">${escapeIncHTML(rep.description || 'No details provided.')}</div>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <label style="font-size:0.78rem; color:var(--text-muted); font-weight:600;">
            Update Status:
            <select class="inc-status-select" style="margin-left:8px;"
              onchange="updateIncidentReportStatus('${escapeIncAttr(rep.reportId)}', this.value); openIncidentDetailModal('${escapeIncAttr(rep.reportId)}');">
              <option value="OPEN" ${stInfo.code === 'OPEN' ? 'selected' : ''}>Open</option>
              <option value="IN_REVIEW" ${stInfo.code === 'IN_REVIEW' ? 'selected' : ''}>In Review</option>
              <option value="RESOLVED" ${stInfo.code === 'RESOLVED' ? 'selected' : ''}>Resolved</option>
            </select>
          </label>
          <button type="button" class="dev-btn primary" onclick="closeDevModal()">Close</button>
        </div>
      </div>
    `);
  };

  window.renderIncidentsSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;
    const allReports = window.getAllIncidentReports();
    const openCount = allReports.filter(
      (r) => normalizeIncidentStatus(r && r.status) === 'OPEN'
    ).length;
    const reviewCount = allReports.filter(
      (r) => normalizeIncidentStatus(r && r.status) === 'IN_REVIEW'
    ).length;
    const resolvedCount = allReports.filter(
      (r) => normalizeIncidentStatus(r && r.status) === 'RESOLVED'
    ).length;

    const q = incidentSearchQuery.trim().toLowerCase();
    const filtered = allReports.filter((r) => {
      if (!r) return false;
      const stCode = normalizeIncidentStatus(r.status);
      if (incidentStatusFilter !== 'ALL' && stCode !== incidentStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.reportId || '').toLowerCase().includes(q) ||
        String(r.subject || '').toLowerCase().includes(q) ||
        String(r.category || '').toLowerCase().includes(q) ||
        String(r.description || '').toLowerCase().includes(q) ||
        String(r.username || '').toLowerCase().includes(q) ||
        String(r.customerId || '').toLowerCase().includes(q) ||
        String(r.customerName || '').toLowerCase().includes(q)
      );
    });

    const hasActiveFilters = Boolean(q || incidentStatusFilter !== 'ALL');

    view.innerHTML = `
      <div class="dev-panel">
        <div class="inc-filter-bar">
          <div class="dev-search-box">
            <input type="text" id="dev-incident-search" class="dev-search-input"
              placeholder="Search by Report ID, Subject, Category, Description, or Customer..."
              value="${escapeIncAttr(incidentSearchQuery)}">
            <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
          </div>
          <select class="dev-select" onchange="setIncidentStatusFilter(this.value)" title="Filter Incident Reports by Status">
            <option value="ALL" ${incidentStatusFilter === 'ALL' ? 'selected' : ''}>All Reports (${allReports.length})</option>
            <option value="OPEN" ${incidentStatusFilter === 'OPEN' ? 'selected' : ''}>Open (${openCount})</option>
            <option value="IN_REVIEW" ${incidentStatusFilter === 'IN_REVIEW' ? 'selected' : ''}>In Review (${reviewCount})</option>
            <option value="RESOLVED" ${incidentStatusFilter === 'RESOLVED' ? 'selected' : ''}>Resolved (${resolvedCount})</option>
          </select>
          ${
            hasActiveFilters
              ? `<button type="button" class="dev-btn" onclick="resetIncidentFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
              : ''
          }
        </div>

        <div class="dev-toolbar">
          <div class="dev-panel-title">Incident Reports</div>
          <div class="inc-summary-pills">
            <span class="inc-pill open">Open: ${openCount}</span>
            <span class="inc-pill review">In Review: ${reviewCount}</span>
            <span class="inc-pill resolved">Resolved: ${resolvedCount}</span>
          </div>
        </div>

        <div class="dev-table-wrap">
          <table class="dev-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Reported By</th>
                <th>Category & Subject</th>
                <th>Description</th>
                <th>Date</th>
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
                          ? 'No incident reports matched your active filter. <button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetIncidentFilters()">Reset Filters</button>'
                          : 'No incident reports submitted by customers yet.'
                      }
                    </td></tr>`
                  : filtered
                      .map((r) => {
                        const stInfo = getStatusBadgeInfo(r.status);
                        const cleanUser = String(r.username || '').replace(/^@+/, '');
                        const safeIdAttr = escapeIncAttr(r.reportId);
                        return `
                          <tr>
                            <td><span class="id-code-pill">${escapeIncHTML(r.reportId)}</span></td>
                            <td>
                              <div style="font-weight:700; color:var(--text-cream);">${escapeIncHTML(r.customerName || cleanUser || 'Customer')}</div>
                              <div style="font-family:monospace; font-size:0.74rem; color:var(--text-muted); margin-top:2px;">
                                @${escapeIncHTML(cleanUser || 'N/A')} • ${escapeIncHTML(r.customerId || 'N/A')}
                              </div>
                            </td>
                            <td>
                              <div style="font-weight:700; color:var(--text-cream);">${escapeIncHTML(r.subject || 'Incident Report')}</div>
                              <div style="font-size:0.74rem; color:var(--text-muted); margin-top:2px;">${escapeIncHTML(r.category || 'General Issue')}</div>
                            </td>
                            <td>
                              <div class="inc-desc-snippet">${escapeIncHTML(r.description || '')}</div>
                            </td>
                            <td style="white-space:nowrap;">${formatIncDate(r.submittedAt)}</td>
                            <td style="white-space:nowrap;">
                              <select class="inc-status-select"
                                onchange="updateIncidentReportStatus('${safeIdAttr}', this.value)"
                                title="Update Incident Status">
                                <option value="OPEN" ${stInfo.code === 'OPEN' ? 'selected' : ''}>Open</option>
                                <option value="IN_REVIEW" ${stInfo.code === 'IN_REVIEW' ? 'selected' : ''}>In Review</option>
                                <option value="RESOLVED" ${stInfo.code === 'RESOLVED' ? 'selected' : ''}>Resolved</option>
                              </select>
                            </td>
                            <td style="white-space:nowrap;">
                              <button type="button" class="tbl-btn" onclick="openIncidentDetailModal('${safeIdAttr}')">View</button>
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

    const inp = document.getElementById('dev-incident-search');
    if (inp) {
      inp.addEventListener('input', (e) => {
        incidentSearchQuery = e.target.value;
        window.renderIncidentsSection();
        const el = document.getElementById('dev-incident-search');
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
    const isTyping = activeInp && activeInp.id === 'dev-incident-search';
    const modal = document.getElementById('dev-modal');
    const isModalOpen = modal && modal.classList.contains('open');
    if (view && !isTyping && !isModalOpen && typeof window.activeDevTab !== 'undefined' && window.activeDevTab === 'incidents') {
      window.renderIncidentsSection();
    }
  });
})();
