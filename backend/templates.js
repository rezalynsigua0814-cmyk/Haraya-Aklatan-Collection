// backend/templates.js
// Clean Notification Templates Manager:
// - 4-column table (no raw placeholder clutter)
// - Clickable placeholder chips in Add & Edit modals
// - Live customer preview with sample values
// - Clear Purpose/Trigger dropdown when creating new notification messages
(function () {
  const TEMPLATES_STORAGE_KEY = 'haraya_notification_templates_v1';
  const CUSTOM_TEMPLATES_STORAGE_KEY = 'haraya_custom_notification_templates_v1';

  let templateSearchQuery = '';
  let selectedTemplateCategory = 'ALL';

  const QUICK_PLACEHOLDERS = [
    { label: 'First Name', token: '{firstName}', sample: 'Maria' },
    { label: 'Book Title', token: '{bookTitle}', sample: 'Noli Me Tángere' },
    { label: 'Author', token: '{author}', sample: 'José Rizal' },
    { label: 'Genre', token: '{genre}', sample: 'Classic' },
    { label: 'Duration', token: '{duration}', sample: '15 Days' },
    { label: 'Due Date', token: '{dueDate}', sample: 'Dec 15, 2026' },
    { label: 'Book ID', token: '{bookId}', sample: 'BK-001' },
    { label: 'Amount', token: '{rentalAmount}', sample: '150.00' }
  ];

  const SAMPLE_PREVIEW_VARS = {
    firstName: 'Maria',
    bookTitle: 'Noli Me Tángere',
    title: 'Noli Me Tángere',
    author: 'José Rizal',
    genre: 'Classic',
    duration: '15 Days',
    dueDate: 'Dec 15, 2026',
    anniversaryDate: 'Dec 10, 2026',
    daysRemaining: '5 days left',
    deadlineDate: 'Dec 13, 2026',
    graceDaysLeft: '2',
    bookId: 'BK-001',
    submissionId: 'SUB-004',
    note: '',
    reason: 'Incomplete manuscript details.',
    renterUsername: '@juan_reader',
    rentalAmount: '150.00',
    ownerShare: '135.00',
    systemFee: '15.00',
    monthLabel: 'November 2026',
    rentalCount: '4',
    grossAmount: '600.00',
    payoutAmount: '540.00'
  };

  const DEFAULT_NOTIFICATION_TEMPLATES = [
    {
      id: 'WELCOME_GREETING',
      category: 'Account',
      name: 'Welcome Greeting',
      trigger: "Sent upon a customer's first verified login",
      placeholders: '{firstName}',
      title: 'Welcome to Haraya Aklatan, {firstName}!',
      message:
        'Your account has been verified and activated. Enjoy exploring our Philippine literary collection.'
    },
    {
      id: 'RENTAL_EXPIRING_1DAY',
      category: 'Rentals',
      name: '24-Hour Rental Expiration Alert',
      trigger: 'Sent 1 day before a book rental expires',
      placeholders: '{duration}, {bookTitle}, {dueDate}',
      title: 'The Book Will Expire Soon',
      message:
        'Your {duration} rental for "{bookTitle}" will expire in 1 day (Due: {dueDate}). Finish reading or renew before it moves to Expired Rentals.'
    },
    {
      id: 'NEW_BOOK_UPLOAD',
      category: 'Catalog',
      name: 'New Book Published Alert',
      trigger: 'Sent when a new book is published to the collection',
      placeholders: '{title}, {author}, {genre}',
      title: 'New Book Uploaded',
      message: '"{title}" by {author} ({genre}) is now available in the collection!'
    },
    {
      id: 'REACTIVATION_NOTICE',
      category: 'Annual Renewal',
      name: 'Annual Re-Activation Reminder (1 Week Before)',
      trigger: 'Sent 7 days before the 1-year account anniversary',
      placeholders: '{anniversaryDate}, {daysRemaining}, {deadlineDate}',
      title: 'Mandatory Annual Account Re-Activation Form Available',
      message:
        'Your 1-year account anniversary is on {anniversaryDate} ({daysRemaining}). Click this notification to answer the Annual Activation Form. You have until {deadlineDate} (3-day grace margin) before automatic account deletion.'
    },
    {
      id: 'REACTIVATION_GRACE',
      category: 'Annual Renewal',
      name: 'Annual Re-Activation Grace Period Alert',
      trigger: 'Sent during the 3-day grace period after anniversary passes',
      placeholders: '{anniversaryDate}, {graceDaysLeft}',
      title: 'Urgent: {graceDaysLeft} Day(s) Left in 3-Day Re-Activation Margin',
      message:
        'Your account anniversary ({anniversaryDate}) has passed! Please click here and complete the Annual Re-Activation Form within {graceDaysLeft} day(s) to prevent automatic account deletion.'
    },
    {
      id: 'SUBMISSION_APPROVED',
      category: 'Customer Uploads',
      name: 'Book Upload Approved & Revenue Share Notice',
      trigger: "Sent when a developer approves a customer's book upload",
      placeholders: '{bookId}, {title}, {note}',
      title: 'Book Upload Approved & Published ({bookId})',
      message:
        'Your book "{title}" has been APPROVED to be published on Haraya Aklatan! Revenue Terms: 10% of the rental payment per book will go to the system, and the remaining 90% will go to you. The system will notify you whenever your book is rented, and payouts are processed monthly (End of Month). {note}'
    },
    {
      id: 'SUBMISSION_REJECTED',
      category: 'Customer Uploads',
      name: 'Book Upload Request Rejected Notice',
      trigger: "Sent when a developer rejects a customer's book upload",
      placeholders: '{submissionId}, {title}, {reason}',
      title: 'Book Upload Request Rejected ({submissionId})',
      message:
        'Your book upload request for "{title}" has been REJECTED and will not be published on the website. Developer Note: {reason}'
    },
    {
      id: 'OWNER_RENTAL_ALERT',
      category: 'Customer Uploads',
      name: 'Customer-Uploader Book Rented Alert',
      trigger: 'Sent when another customer rents a customer-uploaded book',
      placeholders:
        '{bookId}, {title}, {renterUsername}, {duration}, {rentalAmount}, {ownerShare}, {systemFee}',
      title: 'Your Uploaded Book Was Rented ({bookId})',
      message:
        'Your book "{title}" has been rented by "{renterUsername}" ({duration}, ₱{rentalAmount}). Your 90% share: ₱{ownerShare} (10% system fee: ₱{systemFee}). Payout is processed automatically at the end of the month.'
    },
    {
      id: 'MONTHLY_PAYOUT',
      category: 'Customer Uploads',
      name: 'End-of-Month Payout Completed Notice',
      trigger: "Sent at month-end when an uploader's book has rentals",
      placeholders: '{monthLabel}, {rentalCount}, {grossAmount}, {payoutAmount}, {systemFee}',
      title: 'End-of-Month Rental Payout Received ({monthLabel})',
      message:
        'Your end-of-month payout for {monthLabel} has been processed for {rentalCount} rental(s) (Total Rentals: ₱{grossAmount}). You receive 90%: ₱{payoutAmount} (10% system fee: ₱{systemFee}).'
    }
  ];

  (function injectBackendTemplatesStyles() {
    if (document.getElementById('backend-templates-styles')) return;
    const style = document.createElement('style');
    style.id = 'backend-templates-styles';
    style.textContent = `
      .tpl-filter-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .tpl-filter-bar .dev-search-box {
        flex: 1;
        min-width: 240px;
        margin-bottom: 0;
      }
      .tpl-name-cell {
        font-weight: 700;
        color: var(--text-cream);
        line-height: 1.35;
      }
      .tpl-trigger-sub {
        font-size: 0.74rem;
        color: var(--text-muted);
        margin-top: 3px;
        line-height: 1.4;
      }
      .tpl-title-cell {
        font-size: 0.84rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 4px;
        line-height: 1.35;
      }
      .tpl-msg-snippet {
        font-size: 0.78rem;
        color: #cfc6ba;
        line-height: 1.45;
        max-width: 460px;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
        word-break: break-word;
      }
      .tpl-chip-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }
      .tpl-var-chip {
        background: rgba(38, 29, 23, 0.95);
        border: 1px solid rgba(140, 98, 57, 0.65);
        color: var(--text-cream);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.7rem;
        font-weight: 600;
        padding: 4px 9px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .tpl-var-chip:hover {
        background: var(--btn-brown);
        border-color: var(--text-cream);
      }
      .tpl-preview-box {
        background: rgba(18, 14, 11, 0.95);
        border: 1px solid rgba(140, 98, 57, 0.55);
        border-left: 3px solid #e6b46b;
        border-radius: 8px;
        padding: 12px 14px;
        margin-top: 12px;
        margin-bottom: 14px;
      }
      .tpl-preview-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #e6b46b;
        font-weight: 700;
        margin-bottom: 6px;
      }
      .tpl-preview-title {
        font-size: 0.9rem;
        font-weight: 700;
        color: var(--text-cream);
        margin-bottom: 4px;
      }
      .tpl-preview-msg {
        font-size: 0.82rem;
        color: #d8d0c5;
        line-height: 1.55;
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

  function loadSavedTemplatesMap() {
    try {
      const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveTemplatesMap(mapObj) {
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(mapObj));
    } catch (e) {}
  }

  function loadCustomTemplatesList() {
    try {
      const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveCustomTemplatesList(list) {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function detectPlaceholders(titleStr, msgStr) {
    const combined = `${titleStr || ''} ${msgStr || ''}`;
    const matches = combined.match(/\{[a-zA-Z0-9_]+\}/g) || [];
    const unique = Array.from(new Set(matches));
    return unique.length > 0 ? unique.join(', ') : 'None';
  }

  window.formatNotificationTemplate = function (templateStr, vars = {}) {
    let out = String(templateStr || '');
    Object.entries(vars || {}).forEach(([k, v]) => {
      const safeVal = v === undefined || v === null ? '' : String(v);
      out = out.split(`{${k}}`).join(safeVal);
    });
    return out;
  };

  window.getAllNotificationTemplates = function () {
    const savedMap = loadSavedTemplatesMap();
    const customList = loadCustomTemplatesList();

    const builtIns = DEFAULT_NOTIFICATION_TEMPLATES.map((def) => {
      const override = savedMap[def.id];
      if (!override) {
        return { ...def, isCustom: false, isCustomized: false };
      }
      const title =
        typeof override.title === 'string' && override.title.trim() ? override.title : def.title;
      const message =
        typeof override.message === 'string' && override.message.trim()
          ? override.message
          : def.message;
      const isCustomized = title !== def.title || message !== def.message;
      return {
        ...def,
        title,
        message,
        isCustom: false,
        isCustomized
      };
    });

    const customs = customList
      .filter((c) => c && c.id && c.name)
      .map((c) => {
        const override = savedMap[c.id];
        const title =
          override && typeof override.title === 'string' && override.title.trim()
            ? override.title
            : c.title;
        const message =
          override && typeof override.message === 'string' && override.message.trim()
            ? override.message
            : c.message;
        return {
          id: c.id,
          category: c.category || 'Announcements',
          name: c.name,
          trigger: c.trigger || 'Manual / Custom Announcement',
          placeholders: detectPlaceholders(title, message),
          title,
          message,
          isCustom: true,
          isCustomized: true
        };
      });

    return [...builtIns, ...customs];
  };

  window.getNotificationTemplateById = function (
    templateId,
    fallbackTitle = '',
    fallbackMessage = ''
  ) {
    const found = window.getAllNotificationTemplates().find((t) => t.id === templateId);
    return {
      title: found ? found.title : fallbackTitle,
      message: found ? found.message : fallbackMessage
    };
  };

  window.setTemplateCategoryFilter = function (cat) {
    selectedTemplateCategory = cat || 'ALL';
    window.renderTemplatesSection();
  };

  window.resetTemplateFilters = function () {
    templateSearchQuery = '';
    selectedTemplateCategory = 'ALL';
    window.renderTemplatesSection();
  };

  window.insertTemplatePlaceholder = function (fieldId, token, previewTitleId, previewMsgId, titleInputId, msgInputId) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    const start = el.selectionStart || el.value.length;
    const end = el.selectionEnd || el.value.length;
    el.value = el.value.slice(0, start) + token + el.value.slice(end);
    el.focus();
    const nextPos = start + token.length;
    el.setSelectionRange(nextPos, nextPos);
    window.updateTemplateLivePreview(titleInputId, msgInputId, previewTitleId, previewMsgId);
  };

  window.updateTemplateLivePreview = function (titleInputId, msgInputId, previewTitleId, previewMsgId) {
    const titleVal = (document.getElementById(titleInputId)?.value || '').trim();
    const msgVal = (document.getElementById(msgInputId)?.value || '').trim();
    const pt = document.getElementById(previewTitleId);
    const pm = document.getElementById(previewMsgId);
    if (pt) {
      pt.textContent = titleVal
        ? window.formatNotificationTemplate(titleVal, SAMPLE_PREVIEW_VARS)
        : 'Your notification title will appear here...';
    }
    if (pm) {
      pm.textContent = msgVal
        ? window.formatNotificationTemplate(msgVal, SAMPLE_PREVIEW_VARS)
        : 'Your notification message will appear here...';
    }
  };

  function buildPlaceholderChipsHTML(targetMsgId, titleInputId, msgInputId, previewTitleId, previewMsgId) {
    return `
      <div style="font-size:0.72rem; color:var(--text-muted); margin-top:6px;">
        Click to insert dynamic info into your message:
      </div>
      <div class="tpl-chip-bar">
        ${QUICK_PLACEHOLDERS.map(
          (p) => `
            <button type="button" class="tpl-var-chip"
              onclick="insertTemplatePlaceholder('${targetMsgId}', '${escAttr(p.token)}', '${previewTitleId}', '${previewMsgId}', '${titleInputId}', '${msgInputId}')">
              + ${escHTML(p.label)}
            </button>
          `
        ).join('')}
      </div>
    `;
  }

  /* ================= VIEW MODAL ================= */
  window.openViewTemplateModal = function (templateId) {
    const tpl = window.getAllNotificationTemplates().find((t) => t.id === templateId);
    if (!tpl || typeof openDevModal !== 'function') return;
    const safeIdAttr = escAttr(tpl.id);
    const statusBadge = tpl.isCustom
      ? '<span class="status-badge ok">Custom</span>'
      : tpl.isCustomized
      ? '<span class="status-badge ok">Edited</span>'
      : '<span class="status-badge neutral">Default</span>';

    const previewTitle = window.formatNotificationTemplate(tpl.title, SAMPLE_PREVIEW_VARS);
    const previewMsg = window.formatNotificationTemplate(tpl.message, SAMPLE_PREVIEW_VARS);

    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">${escHTML(tpl.name)}</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
        <span class="status-badge neutral">${escHTML(tpl.category)}</span>
        ${statusBadge}
      </div>
      <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:14px;">
        <strong>When it's used:</strong> ${escHTML(tpl.trigger)}
      </div>
      <div class="tpl-preview-box">
        <div class="tpl-preview-label">Customer Preview (Sample Data)</div>
        <div class="tpl-preview-title">${escHTML(previewTitle)}</div>
        <div class="tpl-preview-msg">${escHTML(previewMsg)}</div>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
        <button type="button" class="dev-btn" onclick="openEditTemplateModal('${safeIdAttr}')">Edit Message</button>
        <button type="button" class="dev-btn primary" onclick="closeDevModal()">Close</button>
      </div>
    `);
  };

  /* ================= ADD NEW TEMPLATE MODAL ================= */
  window.openAddTemplateModal = function () {
    if (typeof openDevModal !== 'function') return;
    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">Create New Notification Message</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <form onsubmit="submitNewNotificationTemplate(event)">
        <div class="dev-form-grid">
          <div class="dev-field">
            <label for="add-tpl-name">Template Name *</label>
            <input type="text" id="add-tpl-name" required placeholder="e.g., Holiday Reading Promo">
          </div>
          <div class="dev-field">
            <label for="add-tpl-category">Category *</label>
            <select id="add-tpl-category" required>
              <option value="Announcements">Announcements</option>
              <option value="Rentals">Rentals</option>
              <option value="Catalog">Catalog</option>
              <option value="Account">Account</option>
              <option value="Customer Uploads">Customer Uploads</option>
              <option value="Annual Renewal">Annual Renewal</option>
            </select>
          </div>
        </div>
        <div class="dev-field">
          <label for="add-tpl-trigger">When is this notification used?</label>
          <select id="add-tpl-trigger">
            <option value="Manual / Custom Announcement">Manual / Custom Announcement</option>
            <option value="Sent when a rental is confirmed or renewed">Rental Confirmation / Renewal</option>
            <option value="Sent when new books or events are featured">New Book / Featured Event</option>
            <option value="Sent for account or policy reminders">Account / Policy Reminder</option>
          </select>
        </div>
        <div class="dev-field">
          <label for="add-tpl-title">Notification Title *</label>
          <input type="text" id="add-tpl-title" required placeholder="e.g., Hello {firstName}, new books are here!"
            oninput="updateTemplateLivePreview('add-tpl-title', 'add-tpl-message', 'add-tpl-prev-title', 'add-tpl-prev-msg')">
        </div>
        <div class="dev-field">
          <label for="add-tpl-message">Notification Message *</label>
          <textarea id="add-tpl-message" rows="4" required placeholder="Write the message customers will see..."
            oninput="updateTemplateLivePreview('add-tpl-title', 'add-tpl-message', 'add-tpl-prev-title', 'add-tpl-prev-msg')"></textarea>
          ${buildPlaceholderChipsHTML('add-tpl-message', 'add-tpl-title', 'add-tpl-message', 'add-tpl-prev-title', 'add-tpl-prev-msg')}
        </div>
        <div class="tpl-preview-box">
          <div class="tpl-preview-label">Live Customer Preview</div>
          <div class="tpl-preview-title" id="add-tpl-prev-title">Your notification title will appear here...</div>
          <div class="tpl-preview-msg" id="add-tpl-prev-msg">Your notification message will appear here...</div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
          <button type="submit" class="dev-btn primary">Save Notification</button>
        </div>
      </form>
    `);
  };

  window.submitNewNotificationTemplate = function (event) {
    if (event) event.preventDefault();
    const name = (document.getElementById('add-tpl-name')?.value || '').trim();
    const category = (document.getElementById('add-tpl-category')?.value || 'Announcements').trim();
    const trigger = (document.getElementById('add-tpl-trigger')?.value || 'Manual / Custom Announcement').trim();
    const title = (document.getElementById('add-tpl-title')?.value || '').trim();
    const message = (document.getElementById('add-tpl-message')?.value || '').trim();
    if (!name || !title || !message) return;

    const slug = name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24);
    const id = `CUSTOM_${slug || 'TPL'}_${Date.now().toString().slice(-5)}`;

    const customs = loadCustomTemplatesList();
    customs.push({
      id,
      name,
      category,
      trigger,
      placeholders: detectPlaceholders(title, message),
      title,
      message,
      createdAt: Date.now()
    });
    saveCustomTemplatesList(customs);

    if (typeof window.closeDevModal === 'function') window.closeDevModal();
    if (typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    } else {
      window.renderTemplatesSection();
    }
  };

  /* ================= EDIT TEMPLATE MODAL ================= */
  window.openEditTemplateModal = function (templateId) {
    const tpl = window.getAllNotificationTemplates().find((t) => t.id === templateId);
    if (!tpl || typeof openDevModal !== 'function') return;

    const previewTitle = window.formatNotificationTemplate(tpl.title, SAMPLE_PREVIEW_VARS);
    const previewMsg = window.formatNotificationTemplate(tpl.message, SAMPLE_PREVIEW_VARS);

    openDevModal(`
      <div class="dev-modal-header">
        <div class="dev-modal-title">Edit Notification Message</div>
        <button type="button" class="close-nav-btn" onclick="closeDevModal()">×</button>
      </div>
      <form onsubmit="saveEditedNotificationTemplate(event, '${escAttr(tpl.id)}')">
        <div class="dev-field">
          <label>Template Name & Purpose</label>
          <div style="font-size:0.88rem; font-weight:700; color:var(--text-cream);">${escHTML(tpl.name)}</div>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${escHTML(tpl.trigger)}</div>
        </div>
        <div class="dev-field">
          <label for="edit-tpl-title">Notification Title *</label>
          <input type="text" id="edit-tpl-title" required value="${escAttr(tpl.title)}"
            oninput="updateTemplateLivePreview('edit-tpl-title', 'edit-tpl-message', 'edit-tpl-prev-title', 'edit-tpl-prev-msg')">
        </div>
        <div class="dev-field">
          <label for="edit-tpl-message">Notification Message *</label>
          <textarea id="edit-tpl-message" rows="4" required
            oninput="updateTemplateLivePreview('edit-tpl-title', 'edit-tpl-message', 'edit-tpl-prev-title', 'edit-tpl-prev-msg')">${escHTML(tpl.message)}</textarea>
          ${buildPlaceholderChipsHTML('edit-tpl-message', 'edit-tpl-title', 'edit-tpl-message', 'edit-tpl-prev-title', 'edit-tpl-prev-msg')}
        </div>
        <div class="tpl-preview-box">
          <div class="tpl-preview-label">Live Customer Preview</div>
          <div class="tpl-preview-title" id="edit-tpl-prev-title">${escHTML(previewTitle)}</div>
          <div class="tpl-preview-msg" id="edit-tpl-prev-msg">${escHTML(previewMsg)}</div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          ${
            tpl.isCustom
              ? `<button type="button" class="tbl-btn danger" onclick="deleteCustomNotificationTemplate('${escAttr(tpl.id)}')">Delete Template</button>`
              : `<button type="button" class="tbl-btn" onclick="resetSingleNotificationTemplate('${escAttr(tpl.id)}')">Reset to Default</button>`
          }
          <div style="display:flex; gap:10px;">
            <button type="button" class="dev-btn" onclick="closeDevModal()">Cancel</button>
            <button type="submit" class="dev-btn primary">Save Changes</button>
          </div>
        </div>
      </form>
    `);
  };

  window.saveEditedNotificationTemplate = function (event, templateId) {
    if (event) event.preventDefault();
    const titleVal = (document.getElementById('edit-tpl-title')?.value || '').trim();
    const msgVal = (document.getElementById('edit-tpl-message')?.value || '').trim();
    if (!titleVal || !msgVal) return;

    const customs = loadCustomTemplatesList();
    const customIdx = customs.findIndex((c) => c.id === templateId);
    if (customIdx > -1) {
      customs[customIdx] = {
        ...customs[customIdx],
        title: titleVal,
        message: msgVal,
        placeholders: detectPlaceholders(titleVal, msgVal),
        updatedAt: Date.now()
      };
      saveCustomTemplatesList(customs);
    }

    const map = loadSavedTemplatesMap();
    map[templateId] = {
      title: titleVal,
      message: msgVal,
      updatedAt: Date.now()
    };
    saveTemplatesMap(map);

    if (typeof window.closeDevModal === 'function') window.closeDevModal();
    if (typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    } else {
      window.renderTemplatesSection();
    }
  };

  window.resetSingleNotificationTemplate = function (templateId) {
    const map = loadSavedTemplatesMap();
    if (map[templateId]) {
      delete map[templateId];
      saveTemplatesMap(map);
    }
    if (typeof window.closeDevModal === 'function') window.closeDevModal();
    if (typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    } else {
      window.renderTemplatesSection();
    }
  };

  window.deleteCustomNotificationTemplate = function (templateId) {
    if (!confirm('Delete this custom notification template?')) return;
    const customs = loadCustomTemplatesList().filter((c) => c.id !== templateId);
    saveCustomTemplatesList(customs);

    const map = loadSavedTemplatesMap();
    if (map[templateId]) {
      delete map[templateId];
      saveTemplatesMap(map);
    }
    if (typeof window.closeDevModal === 'function') window.closeDevModal();
    if (typeof window.renderActiveDevTab === 'function') {
      window.renderActiveDevTab();
    } else {
      window.renderTemplatesSection();
    }
  };

  /* ================= MAIN TABLE RENDER ================= */
  window.renderTemplatesSection = function () {
    const view = document.getElementById('dev-main-view');
    if (!view) return;

    const allTemplates = window.getAllNotificationTemplates();
    const categories = Array.from(new Set(allTemplates.map((t) => t.category)));
    const q = templateSearchQuery.trim().toLowerCase();

    const filtered = allTemplates.filter((t) => {
      if (selectedTemplateCategory !== 'ALL' && t.category !== selectedTemplateCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.trigger.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q)
      );
    });

    const hasActiveFilters = Boolean(q || selectedTemplateCategory !== 'ALL');

    view.innerHTML = `
      <div class="dev-panel">
        <div class="tpl-filter-bar">
          <div class="dev-search-box">
            <input type="text" id="dev-template-search" class="dev-search-input"
              placeholder="Search notification messages by name, category, or text..."
              value="${escAttr(templateSearchQuery)}">
            <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
          </div>
          <select class="dev-select" onchange="setTemplateCategoryFilter(this.value)" title="Filter by Category">
            <option value="ALL" ${selectedTemplateCategory === 'ALL' ? 'selected' : ''}>All Categories (${allTemplates.length})</option>
            ${categories
              .map(
                (c) =>
                  `<option value="${escAttr(c)}" ${selectedTemplateCategory === c ? 'selected' : ''}>${escHTML(c)}</option>`
              )
              .join('')}
          </select>
          ${
            hasActiveFilters
              ? `<button type="button" class="dev-btn" onclick="resetTemplateFilters()" style="border-color:rgba(217, 130, 43, 0.7); color:#f3b169;">Reset</button>`
              : ''
          }
          <button type="button" class="dev-btn primary" onclick="openAddTemplateModal()">+ New Message</button>
        </div>

        <div class="dev-toolbar">
          <div class="dev-panel-title">Notification Templates</div>
        </div>

        <div class="dev-table-wrap">
          <table class="dev-table">
            <thead>
              <tr>
                <th>Template</th>
                <th>Category</th>
                <th>Notification Message</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `<tr><td colspan="4" style="text-align:center; padding:30px; color:var(--text-muted);">
                      No notification templates matched your filter.
                      ${hasActiveFilters ? '<button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetTemplateFilters()">Reset Filters</button>' : ''}
                    </td></tr>`
                  : filtered
                      .map((t) => {
                        const safeIdAttr = escAttr(t.id);
                        return `
                          <tr>
                            <td>
                              <div class="tpl-name-cell">
                                ${escHTML(t.name)}
                                ${
                                  t.isCustomized
                                    ? `<span class="status-badge ok" style="margin-left:6px; font-size:0.62rem; padding:2px 6px;">${t.isCustom ? 'Custom' : 'Edited'}</span>`
                                    : ''
                                }
                              </div>
                              <div class="tpl-trigger-sub">${escHTML(t.trigger)}</div>
                            </td>
                            <td style="white-space:nowrap;">
                              <span class="status-badge neutral">${escHTML(t.category)}</span>
                            </td>
                            <td>
                              <div class="tpl-title-cell">${escHTML(t.title)}</div>
                              <div class="tpl-msg-snippet">${escHTML(t.message)}</div>
                            </td>
                            <td style="white-space:nowrap;">
                              <div class="table-action-group">
                                <button type="button" class="tbl-btn" onclick="openViewTemplateModal('${safeIdAttr}')">Preview</button>
                                <button type="button" class="tbl-btn" onclick="openEditTemplateModal('${safeIdAttr}')">Edit</button>
                                ${
                                  t.isCustom
                                    ? `<button type="button" class="tbl-btn danger" onclick="deleteCustomNotificationTemplate('${safeIdAttr}')">Delete</button>`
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
      </div>
    `;

    const inp = document.getElementById('dev-template-search');
    if (inp) {
      inp.addEventListener('input', (e) => {
        templateSearchQuery = e.target.value;
        window.renderTemplatesSection();
        const el = document.getElementById('dev-template-search');
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }
  };
})();