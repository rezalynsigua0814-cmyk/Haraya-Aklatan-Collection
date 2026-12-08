// backend/direct-notification.js
// Dedicated Backend "Direct Notification" Section:
// - Enter receiver Customer ID (or pick from registered customers)
// - Optional template pre-fill & dynamic variable personalization
// - Enter message and send directly to the customer's notification inbox
(function () {
  const DIRECT_LOG_STORAGE_KEY = 'haraya_sent_direct_notifications_v1';

  let lastStatusBanner = '';
  let lastStatusIsError = false;
  let draftCustomerId = '';
  let draftTitle = '';
  let draftMessage = '';
  let draftTemplateId = '';

  (function injectDirectNotificationStyles() {
    if (document.getElementById('backend-direct-notification-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-direct-notification-styles';
    style.textContent = `
      .direct-notif-card {
        background: rgba(20, 16, 13, 0.92);
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-radius: 10px;
        padding: 18px 20px;
        margin-bottom: 20px;
      }
      .direct-recipient-meta {
        font-size: 0.76rem;
        color: #9be894;
        margin-top: 4px;
        min-height: 18px;
      }
      .direct-recipient-meta.warn {
        color: #f7c38a;
      }
      .direct-status-banner {
        font-size: 0.82rem;
        font-weight: 700;
        padding: 10px 14px;
        border-radius: 8px;
        margin-bottom: 16px;
        color: #9be894;
        background: rgba(75, 181, 67, 0.14);
        border: 1px solid rgba(75, 181, 67, 0.5);
      }
      .direct-status-banner.err {
        color: #ffb3b0;
        background: rgba(217, 83, 79, 0.16);
        border: 1px solid rgba(217, 83, 79, 0.55);
      }
      .direct-msg-preview {
        background: rgba(13, 10, 9, 0.9);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-left: 3px solid var(--border-brown);
        border-radius: 8px;
        padding: 12px 14px;
        margin-top: 6px;
        margin-bottom: 14px;
      }
      .direct-msg-preview-label {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-muted);
        margin-bottom: 4px;
      }
      .direct-msg-preview-title {
        font-size: 0.88rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 4px;
      }
      .direct-msg-preview-body {
        font-size: 0.82rem;
        color: #d6c8ba;
        line-height: 1.5;
        white-space: pre-wrap;
        word-break: break-word;
      }
    `;
    document.head.appendChild(style);
  })();

  function escHTML(str) {
    if (window.DEV_COMMON && typeof window.DEV_COMMON.escHTML === 'function') {
      return window.DEV_COMMON.escHTML(str);
    }
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escAttr(str) {
    if (window.DEV_COMMON && typeof window.DEV_COMMON.escAttr === 'function') {
      return window.DEV_COMMON.escAttr(str);
    }
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function getCustomersList() {
    if (typeof window.getAllRegisteredCustomers === 'function') {
      return window.getAllRegisteredCustomers();
    }
    try {
      const raw = localStorage.getItem('haraya_registered_users') || '[]';
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function findCustomerByIdOrUser(rawId) {
    const clean = String(rawId || '').replace(/^@+/, '').trim().toLowerCase();
    if (!clean) return null;
    return (
      getCustomersList().find((c) => {
        if (!c) return false;
        const cid = String(c.customerId || c.userId || '').trim().toLowerCase();
        const uname = String(c.username || '').replace(/^@+/, '').trim().toLowerCase();
        return cid === clean || uname === clean;
      }) || null
    );
  }

  function formatTimestamp(ts) {
    if (typeof window.formatLocalDateTime === 'function') {
      return window.formatLocalDateTime(ts);
    }
    const d = new Date(ts || Date.now());
    return isNaN(d.getTime()) ? String(ts || '') : d.toLocaleString();
  }

  function loadDirectLog() {
    try {
      const raw = localStorage.getItem(DIRECT_LOG_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function appendDirectLog(entry) {
    try {
      const list = loadDirectLog();
      list.unshift(entry);
      localStorage.setItem(DIRECT_LOG_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
    } catch (e) {}
  }

  function personalizeText(rawText, customer, fallbackId) {
    let text = String(rawText || '');
    const fullName = customer
      ? String(
          customer.fullName ||
            customer.customerName ||
            `${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
            customer.username ||
            fallbackId
        ).trim()
      : fallbackId;
    const firstName = customer
      ? String(customer.firstName || fullName.split(/\s+/)[0] || 'Reader').trim()
      : 'Reader';
    const username = customer
      ? String(customer.username || '').replace(/^@+/, '').trim()
      : '';
    const customerId = customer
      ? String(customer.customerId || customer.userId || fallbackId).trim()
      : String(fallbackId || '').trim();

    const replacements = {
      '{firstName}': firstName,
      '{fullName}': fullName,
      '{customerName}': fullName,
      '{username}': username ? `@${username}` : '',
      '{customerId}': customerId
    };

    Object.entries(replacements).forEach(([token, val]) => {
      text = text.split(token).join(val);
    });

    if (typeof window.formatNotificationTemplate === 'function') {
      text = window.formatNotificationTemplate(text, {
        firstName,
        fullName,
        username: username ? `@${username}` : '',
        customerId
      });
    }

    return text.trim();
  }

  function pushToCustomerInbox(customer, fallbackId, notifObj) {
    const cleanUser = customer
      ? String(customer.username || '').replace(/^@+/, '').trim()
      : '';
    const normUser = cleanUser.toLowerCase();
    const cleanCid = customer
      ? String(customer.customerId || customer.userId || fallbackId).trim().toUpperCase()
      : String(fallbackId || '').trim().toUpperCase();

    const targetKeys = new Set();
    if (cleanUser) targetKeys.add(`haraya_notifs_v2_${cleanUser}`);
    if (normUser) targetKeys.add(`haraya_notifs_v2_${normUser}`);
    if (cleanCid) targetKeys.add(`haraya_notifs_v2_${cleanCid}`);

    targetKeys.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        const existing = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(existing) ? existing : [];
        if (!list.some((n) => n && n.id === notifObj.id)) {
          list.unshift({
            ...notifObj,
            recipientUsername: cleanUser || undefined,
            recipientCustomerId: cleanCid || undefined
          });
        }
        localStorage.setItem(key, JSON.stringify(list));
      } catch (e) {}
    });

    return { cleanUser, cleanCid };
  }

  window.handleDirectCustomerIdInput = function (val) {
    draftCustomerId = String(val || '');
    const selectEl = document.getElementById('direct-customer-picker');
    const metaEl = document.getElementById('direct-recipient-meta');
    const matched = findCustomerByIdOrUser(draftCustomerId);

    if (selectEl) {
      if (matched) {
        const matchVal = String(matched.customerId || matched.userId || matched.username || '');
        if (selectEl.value !== matchVal) selectEl.value = matchVal;
      } else if (!draftCustomerId.trim()) {
        selectEl.value = '';
      }
    }

    if (metaEl) {
      if (matched) {
        const name =
          matched.fullName ||
          matched.customerName ||
          `${matched.firstName || ''} ${matched.lastName || ''}`.trim() ||
          matched.username;
        const uname = String(matched.username || '').replace(/^@+/, '').trim();
        metaEl.className = 'direct-recipient-meta';
        metaEl.textContent = `Recipient: ${name}${uname ? ` (@${uname})` : ''} • ID: ${matched.customerId || matched.userId || ''}`;
      } else if (draftCustomerId.trim()) {
        metaEl.className = 'direct-recipient-meta warn';
        metaEl.textContent = `Sending directly to ID/Username: "${draftCustomerId.trim()}"`;
      } else {
        metaEl.className = 'direct-recipient-meta';
        metaEl.textContent = '';
      }
    }

    window.refreshDirectNotificationPreview();
  };

  window.handleDirectCustomerPickerChange = function (val) {
    const inputEl = document.getElementById('direct-customer-id-input');
    if (inputEl) inputEl.value = val || '';
    window.handleDirectCustomerIdInput(val || '');
  };

  window.handleDirectTemplateSelect = function (tplId) {
    draftTemplateId = String(tplId || '');
    if (!draftTemplateId || typeof window.getAllNotificationTemplates !== 'function') {
      window.refreshDirectNotificationPreview();
      return;
    }
    const tpl = window.getAllNotificationTemplates().find((t) => t.id === draftTemplateId);
    if (!tpl) return;

    const titleEl = document.getElementById('direct-subject-input');
    const msgEl = document.getElementById('direct-message-input');
    if (titleEl && tpl.title) {
      titleEl.value = tpl.title;
      draftTitle = tpl.title;
    }
    if (msgEl && tpl.message) {
      msgEl.value = tpl.message;
      draftMessage = tpl.message;
    }
    window.refreshDirectNotificationPreview();
  };

  window.refreshDirectNotificationPreview = function () {
    const idVal = (document.getElementById('direct-customer-id-input')?.value ?? draftCustomerId).trim();
    const titleVal = (document.getElementById('direct-subject-input')?.value ?? draftTitle).trim();
    const msgVal = (document.getElementById('direct-message-input')?.value ?? draftMessage).trim();

    draftCustomerId = idVal;
    draftTitle = titleVal;
    draftMessage = msgVal;

    const matched = findCustomerByIdOrUser(idVal);
    const prevTitle = document.getElementById('direct-preview-title');
    const prevBody = document.getElementById('direct-preview-body');

    if (prevTitle) {
      const renderedTitle = personalizeText(titleVal, matched, idVal || 'Customer');
      prevTitle.textContent = renderedTitle || 'Direct Notification from Haraya Aklatan';
    }
    if (prevBody) {
      const renderedBody = personalizeText(msgVal, matched, idVal || 'Customer');
      prevBody.textContent = renderedBody || 'Enter a message to preview how it will appear in the customer notification inbox.';
    }
  };

  window.submitDirectNotificationForm = async function (event) {
    if (event) event.preventDefault();

    const rawReceiverId = (document.getElementById('direct-customer-id-input')?.value || '').trim();
    const rawSubject = (document.getElementById('direct-subject-input')?.value || '').trim();
    const rawMessage = (document.getElementById('direct-message-input')?.value || '').trim();

    if (!rawReceiverId) {
      lastStatusIsError = true;
      lastStatusBanner = 'Please enter the receiver Customer ID.';
      window.renderDirectNotificationSection();
      return;
    }

    if (!rawMessage) {
      lastStatusIsError = true;
      lastStatusBanner = 'Please enter a notification message.';
      window.renderDirectNotificationSection();
      return;
    }

    const matchedCustomer = findCustomerByIdOrUser(rawReceiverId);
    const finalTitle =
      personalizeText(rawSubject, matchedCustomer, rawReceiverId) ||
      'Direct Message from Haraya Aklatan';
    const finalMessage = personalizeText(rawMessage, matchedCustomer, rawReceiverId);

    const nowMs = typeof window.getRealNowMs === 'function' ? window.getRealNowMs() : Date.now();
    const notifId = `DIR-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const senderLabel = String(sessionStorage.getItem('loggedInUser') || '@dev_admin').trim();

    const notifObj = {
      id: notifId,
      type: 'direct_notification',
      category: 'Direct Notification',
      title: finalTitle,
      message: finalMessage,
      read: false,
      isDirect: true,
      sentBy: senderLabel,
      timestamp: nowMs,
      createdAt: new Date(nowMs).toISOString()
    };

    const { cleanUser, cleanCid } = pushToCustomerInbox(matchedCustomer, rawReceiverId, notifObj);

    const recipientName = matchedCustomer
      ? String(
          matchedCustomer.fullName ||
            matchedCustomer.customerName ||
            `${matchedCustomer.firstName || ''} ${matchedCustomer.lastName || ''}`.trim() ||
            cleanUser ||
            cleanCid
        ).trim()
      : rawReceiverId;

    const apiBase = window.HARAYA_API_BASE || '';
    try {
      await fetch(`${apiBase}/api/notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...notifObj,
          recipientCustomerId: cleanCid || rawReceiverId,
          recipientUsername: cleanUser || ''
        })
      });
    } catch (e) {}

    appendDirectLog({
      id: notifId,
      customerId: cleanCid || rawReceiverId,
      username: cleanUser || '',
      recipientName: recipientName,
      title: finalTitle,
      message: finalMessage,
      sentBy: senderLabel,
      sentAt: nowMs
    });

    draftCustomerId = '';
    draftTitle = '';
    draftMessage = '';
    draftTemplateId = '';
    lastStatusIsError = false;
    lastStatusBanner = `Notification sent to ${recipientName} (${cleanCid || rawReceiverId})${cleanUser ? ` / @${cleanUser}` : ''}.`;

    window.dispatchEvent(
      new CustomEvent('harayaDirectNotificationSent', {
        detail: { notification: notifObj, customerId: cleanCid || rawReceiverId, username: cleanUser }
      })
    );

    window.renderDirectNotificationSection();
  };

  window.prefillDirectFromLog = function (logId) {
    const item = loadDirectLog().find((entry) => entry && entry.id === logId);
    if (!item) return;
    draftCustomerId = item.customerId || item.username || '';
    draftTitle = item.title || '';
    draftMessage = item.message || '';
    window.renderDirectNotificationSection();
  };

  window.renderDirectNotificationSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;

    const customers = getCustomersList();
    const templates =
      typeof window.getAllNotificationTemplates === 'function'
        ? window.getAllNotificationTemplates()
        : [];
    const logs = loadDirectLog();
    const matchedCustomer = findCustomerByIdOrUser(draftCustomerId);

    const matchedName = matchedCustomer
      ? String(
          matchedCustomer.fullName ||
            matchedCustomer.customerName ||
            `${matchedCustomer.firstName || ''} ${matchedCustomer.lastName || ''}`.trim() ||
            matchedCustomer.username
        ).trim()
      : '';
    const matchedUser = matchedCustomer
      ? String(matchedCustomer.username || '').replace(/^@+/, '').trim()
      : '';

    const previewTitle =
      personalizeText(draftTitle, matchedCustomer, draftCustomerId || 'Customer') ||
      'Direct Notification from Haraya Aklatan';
    const previewBody =
      personalizeText(draftMessage, matchedCustomer, draftCustomerId || 'Customer') ||
      'Enter a message to preview how it will appear in the customer notification inbox.';

    view.innerHTML = `
      <div class="dev-panel">
        <div class="dev-toolbar">
          <div class="dev-panel-title">Direct Notification</div>
          <div class="dev-toolbar-actions">
            <span class="status-badge neutral">Individual Inbox Delivery</span>
          </div>
        </div>

        ${
          lastStatusBanner
            ? `<div class="direct-status-banner ${lastStatusIsError ? 'err' : ''}">${escHTML(lastStatusBanner)}</div>`
            : ''
        }

        <div class="direct-notif-card">
          <form onsubmit="submitDirectNotificationForm(event)">
            <div class="dev-form-grid">
              <div class="dev-field">
                <label for="direct-customer-id-input">Receiver Customer ID *</label>
                <input
                  type="text"
                  id="direct-customer-id-input"
                  required
                  placeholder="e.g., 202612001 or CUST-001"
                  value="${escAttr(draftCustomerId)}"
                  oninput="handleDirectCustomerIdInput(this.value)"
                >
                <div id="direct-recipient-meta" class="direct-recipient-meta ${!matchedCustomer && draftCustomerId.trim() ? 'warn' : ''}">
                  ${
                    matchedCustomer
                      ? `Recipient: ${escHTML(matchedName)}${matchedUser ? ` (@${escHTML(matchedUser)})` : ''} • ID: ${escHTML(matchedCustomer.customerId || matchedCustomer.userId || '')}`
                      : draftCustomerId.trim()
                        ? `Sending directly to ID/Username: "${escHTML(draftCustomerId.trim())}"`
                        : ''
                  }
                </div>
              </div>

              <div class="dev-field">
                <label for="direct-customer-picker">Quick Select Customer (Optional)</label>
                <select id="direct-customer-picker" onchange="handleDirectCustomerPickerChange(this.value)">
                  <option value="">— Type Customer ID or pick customer —</option>
                  ${customers
                    .map((c) => {
                      const cid = String(c.customerId || c.userId || '').trim();
                      const u = String(c.username || '').replace(/^@+/, '').trim();
                      const name = String(
                        c.fullName ||
                          c.customerName ||
                          `${c.firstName || ''} ${c.lastName || ''}`.trim() ||
                          u ||
                          cid
                      ).trim();
                      const val = cid || u;
                      const isSel =
                        draftCustomerId.trim() &&
                        (cid.toLowerCase() === draftCustomerId.trim().toLowerCase() ||
                          u.toLowerCase() === draftCustomerId.trim().replace(/^@+/, '').toLowerCase());
                      return `<option value="${escAttr(val)}" ${isSel ? 'selected' : ''}>${escHTML(cid || 'NO-ID')} — ${escHTML(name)}${u ? ` (@${escHTML(u)})` : ''}</option>`;
                    })
                    .join('')}
                </select>
              </div>
            </div>

            <div class="dev-form-grid">
              <div class="dev-field">
                <label for="direct-subject-input">Notification Subject / Title</label>
                <input
                  type="text"
                  id="direct-subject-input"
                  placeholder="e.g., Direct Message for {firstName}"
                  value="${escAttr(draftTitle)}"
                  oninput="refreshDirectNotificationPreview()"
                >
              </div>

              <div class="dev-field">
                <label for="direct-template-select">Load From Template (Optional)</label>
                <select id="direct-template-select" onchange="handleDirectTemplateSelect(this.value)">
                  <option value="">— Custom Message —</option>
                  ${templates
                    .map(
                      (t) =>
                        `<option value="${escAttr(t.id)}" ${draftTemplateId === t.id ? 'selected' : ''}>${escHTML(t.name)} (${escHTML(t.category)})</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <div class="dev-field">
              <label for="direct-message-input">Message *</label>
              <textarea
                id="direct-message-input"
                rows="4"
                required
                placeholder="Write the message to send to this customer's notification inbox..."
                oninput="refreshDirectNotificationPreview()"
              >${escHTML(draftMessage)}</textarea>
            </div>

            <div class="direct-msg-preview">
              <div class="direct-msg-preview-label">Customer Notification Preview</div>
              <div class="direct-msg-preview-title" id="direct-preview-title">${escHTML(previewTitle)}</div>
              <div class="direct-msg-preview-body" id="direct-preview-body">${escHTML(previewBody)}</div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button type="submit" class="dev-btn primary">Send Notification</button>
            </div>
          </form>
        </div>

        <div class="dev-toolbar" style="margin-top: 8px;">
          <div class="dev-panel-title" style="font-size: 1rem;">Sent Direct Notifications (${logs.length})</div>
        </div>

        <div class="dev-table-wrap">
          <table class="dev-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Recipient</th>
                <th>Notification Message</th>
                <th>Sent At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                logs.length === 0
                  ? `<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--text-muted);">No direct notifications sent yet.</td></tr>`
                  : logs
                      .map((entry) => {
                        const safeLogId = escAttr(entry.id);
                        return `
                          <tr>
                            <td><span class="id-code-pill">${escHTML(entry.customerId || 'N/A')}</span></td>
                            <td>
                              <div style="font-weight:700; color:var(--text-cream);">${escHTML(entry.recipientName || 'Customer')}</div>
                              ${entry.username ? `<div style="font-family:monospace; font-size:0.75rem; color:var(--text-muted);">@${escHTML(entry.username)}</div>` : ''}
                            </td>
                            <td>
                              <div style="font-weight:700; color:var(--text-cream); margin-bottom:2px;">${escHTML(entry.title || '')}</div>
                              <div style="font-size:0.8rem; color:#cfc6ba; line-height:1.4;">${escHTML(entry.message || '')}</div>
                            </td>
                            <td style="white-space:nowrap;">${escHTML(formatTimestamp(entry.sentAt))}</td>
                            <td style="white-space:nowrap;">
                              <button type="button" class="tbl-btn" onclick="prefillDirectFromLog('${safeLogId}')">Use Again</button>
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
  };
})();
