// backend/overview.js
// Summary KPIs (accurate Total Revenue: 100% Dev Books + 10% Customer Books),
// top-rented titles, and JSON/CSV export/import controls.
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
      .ov-export-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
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
  };

  window.renderOverviewSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view || !window.DEV_COMMON) return;
    const { escHTML } = window.DEV_COMMON;

    const orders = typeof window.getAllSystemOrders === 'function' ? window.getAllSystemOrders() : [];
    const activeRentals = orders.filter((o) => String(o.status || '').toUpperCase() === 'ACTIVE').length;
    const expiredRentals = orders.filter((o) => String(o.status || '').toUpperCase() === 'EXPIRED').length;

    const grossRentals = orders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const devBookRevenue = orders
      .filter((o) => !o.isCustomerUploaded)
      .reduce((s, o) => s + (Number(o.websiteRevenue) || 0), 0);
    const custBookDevShare = orders
      .filter((o) => o.isCustomerUploaded)
      .reduce((s, o) => s + (Number(o.websiteRevenue) || 0), 0);
    const totalRevenue = devBookRevenue + custBookDevShare;
    const uploaderPayouts = orders.reduce((s, o) => s + (Number(o.uploaderPayout) || 0), 0);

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
      prev.revenue += Number(o.totalAmount) || 0;
      titleMap.set(key, prev);
    });

    const topTitles = Array.from(titleMap.values())
      .sort((a, b) => b.rentals - a.rentals || b.revenue - a.revenue)
      .slice(0, 5);
    const maxRentals = topTitles.length > 0 ? Math.max(1, topTitles[0].rentals) : 1;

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
            <div class="ov-subpanel-title">Export CSV Datasets & Backup</div>
            <p class="settings-card-sub" style="color:var(--text-muted); font-size:0.8rem; margin-bottom:12px;">
              Download CSV tables or export/restore full localStorage system data as JSON.
            </p>
            <div class="ov-export-stack">
              <div class="ov-export-row">
                <button type="button" class="tbl-btn" onclick="DEV_COMMON.exportDatasetCSV('books')">Books CSV</button>
                <button type="button" class="tbl-btn" onclick="DEV_COMMON.exportDatasetCSV('orders')">Orders CSV</button>
                <button type="button" class="tbl-btn" onclick="DEV_COMMON.exportDatasetCSV('reviews')">Reviews CSV</button>
                <button type="button" class="tbl-btn" onclick="DEV_COMMON.exportDatasetCSV('templates')">Templates CSV</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  };
})();
