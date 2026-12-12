// frontend/notification.js
// Handles all 5 Notification Rules (including exact 24h-before rental expiration warning with One-Click Renewal),
// Annual Account Re-Activation Form, 3-Day Grace Margin Auto-Deletion (customer end),
// Monthly End-of-Month Payout processing for customer-uploaders,
// Unread Red Dot indicators (notification icon + notification sidebar),
// and Notification Dropdown + Full Notification Portal UI.

(function injectNotifRedDotStyles() {
  if (document.getElementById('haraya-notif-red-dot-styles')) return;
  const style = document.createElement('style');
  style.id = 'haraya-notif-red-dot-styles';
  style.textContent = `
    #notif-unread-dot {
      position: absolute !important;
      top: 5px !important;
      right: 5px !important;
      width: 10px !important;
      height: 10px !important;
      border-radius: 50% !important;
      background: #ff3b30 !important;
      border: 1.5px solid #14100d !important;
      box-shadow: 0 0 8px rgba(255, 59, 48, 0.95) !important;
      z-index: 5 !important;
      pointer-events: none !important;
    }
    #side-notif-dot {
      width: 9px !important;
      height: 9px !important;
      border-radius: 50% !important;
      background: #ff3b30 !important;
      box-shadow: 0 0 8px rgba(255, 59, 48, 0.95) !important;
      margin-left: 8px !important;
      vertical-align: middle !important;
      flex-shrink: 0 !important;
    }
  `;
  document.head.appendChild(style);
})();

let _serverNotifsCache = [];
let _isFetchingServerNotifs = false;

function getNotifStorageKeys() {
  const raw = (sessionStorage.getItem('loggedInUser') || 'guest').trim().toLowerCase();
  const clean = raw.replace(/^@+/, '') || 'guest';
  const cid = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
  return Array.from(
    new Set(
      [
        `haraya_notifs_v2_${raw}`,
        `haraya_notifs_v2_${clean}`,
        `haraya_notifs_v2_@${clean}`,
        cid ? `haraya_notifs_v2_${cid}` : ''
      ].filter(Boolean)
    )
  );
}

function getNotifStorageKey() {
  return getNotifStorageKeys()[0];
}

function getKnownBooksKey() {
  const user = (sessionStorage.getItem('loggedInUser') || 'guest').trim().toLowerCase();
  return `haraya_known_books_${user}`;
}

function getActivationStateKey() {
  const user = (sessionStorage.getItem('loggedInUser') || 'guest').trim().toLowerCase();
  return `haraya_annual_activation_${user}`;
}

function escapeNotifHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escapeNotifAttr(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&' + 'amp;')
    .replace(/"/g, '&' + 'quot;')
    .replace(/'/g, '&' + '#39;')
    .replace(/</g, '&' + 'lt;')
    .replace(/>/g, '&' + 'gt;');
}

function formatNotificationTime(createdAt) {
  if (!createdAt) return '';
  const ts = typeof createdAt === 'number' ? createdAt : new Date(createdAt).getTime();
  if (isNaN(ts)) return String(createdAt);
  const diffMs = Date.now() - ts;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);
  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Date(ts).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function getCurrentUserSignupRecord() {
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
  const normUser = username.replace(/^@+/, '').replace(/_/g, ' ').toLowerCase();
  const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
  let localUsers = [];
  let backupProfiles = [];
  try {
    localUsers = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
  } catch (e) {}
  try {
    backupProfiles = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
  } catch (e) {}

  const allSources = [...backupProfiles, ...storeUsers, ...localUsers].filter((u) => {
    if (!u) return false;
    const st = String(u.accountStatus || '').toUpperCase();
    return u.isActivated !== false && st !== 'NOT_ACTIVATED' && st !== 'DEACTIVATED' && st !== 'INACTIVE';
  });

  const found =
    (currentCustId
      ? allSources.find((u) => String(u.customerId || u.userId || '').trim().toUpperCase() === currentCustId)
      : null) ||
    allSources.find((u) => {
      if (!u || !u.username) return false;
      const uClean = String(u.username).replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      return uClean === normUser || String(u.username).trim().toLowerCase() === username.toLowerCase();
    });

  if (found && !found.createdAt && !found.signupDate) {
    found.createdAt = new Date().toISOString();
    found.signupDate = found.createdAt;
    try {
      const profiles = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
      const idx = profiles.findIndex(
        (p) =>
          p &&
          ((currentCustId && String(p.customerId || p.userId || '').toUpperCase() === currentCustId) ||
            (p.username && p.username.toLowerCase() === found.username.toLowerCase()))
      );
      if (idx > -1) {
        profiles[idx].createdAt = found.createdAt;
        profiles[idx].signupDate = found.signupDate;
      } else {
        profiles.push(found);
      }
      localStorage.setItem('haraya_user_profiles', JSON.stringify(profiles));
    } catch (e) {}
  }
  return found || null;
}

function isNotificationForCurrentUser(item) {
  if (!item || typeof item !== 'object') return false;
  const rawUser = (sessionStorage.getItem('loggedInUser') || '').trim().toLowerCase();
  const cleanUser = rawUser.replace(/^@+/, '').replace(/_/g, ' ').trim();
  const rec = getCurrentUserSignupRecord();
  const cid = String(
    (rec && (rec.customerId || rec.userId)) ||
      sessionStorage.getItem('loggedInCustomerId') ||
      ''
  )
    .trim()
    .toUpperCase();

  const targetCid = String(item.recipientCustomerId || item.customerId || '').trim().toUpperCase();
  const targetUser = String(item.recipientUsername || item.username || '')
    .replace(/^@+/, '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();

  if (!targetCid && !targetUser) return true;
  if (cid && targetCid && cid === targetCid) return true;
  if (cleanUser && targetUser && cleanUser === targetUser) return true;
  return false;
}

function loadRawNotifications() {
  const keys = getNotifStorageKeys();
  const map = new Map();

  const upsertNotif = (item) => {
    if (!item || typeof item !== 'object') return;
    const rawCreated =
      typeof item.createdAt === 'number'
        ? item.createdAt
        : typeof item.timestamp === 'number'
          ? item.timestamp
          : item.createdAt
            ? new Date(item.createdAt).getTime()
            : Date.now();
    const createdAt = isNaN(rawCreated) ? Date.now() : rawCreated;
    const dedupeKey = String(item.eventId || item.id || `${item.title}_${createdAt}`);
    const prev = map.get(dedupeKey);
    if (!prev) {
      map.set(dedupeKey, {
        ...item,
        id: item.id || dedupeKey,
        createdAt,
        read: Boolean(item.read)
      });
    } else {
      map.set(dedupeKey, {
        ...prev,
        ...item,
        id: prev.id || item.id || dedupeKey,
        createdAt: Math.max(prev.createdAt || 0, createdAt),
        read: Boolean(prev.read || item.read)
      });
    }
  };

  _serverNotifsCache.filter(isNotificationForCurrentUser).forEach(upsertNotif);

  keys.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      parsed.forEach(upsertNotif);
    } catch (e) {}
  });

  return Array.from(map.values());
}

function saveUserNotifications(list) {
  const safeList = Array.isArray(list) ? list : [];
  getNotifStorageKeys().forEach((key) => {
    try {
      localStorage.setItem(key, JSON.stringify(safeList));
    } catch (e) {}
  });
}

async function syncServerNotificationsForUser() {
  if (_isFetchingServerNotifs) return;
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  if (!username) return;
  _isFetchingServerNotifs = true;
  try {
    const allServer =
      typeof window.fetchServerNotifications === 'function'
        ? await window.fetchServerNotifications()
        : await (async () => {
            const apiBase = window.HARAYA_API_BASE || '';
            const res = await fetch(`${apiBase}/api/notifications?_=${Date.now()}`, {
              cache: 'no-store'
            });
            if (!res.ok) return [];
            const data = await res.json();
            return Array.isArray(data) ? data : [];
          })();

    _serverNotifsCache = Array.isArray(allServer) ? allServer : [];
    const merged = loadRawNotifications().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    saveUserNotifications(merged);
    applyUnreadRedDots(merged);

    const drop = document.getElementById('notif-dropdown');
    if (drop && drop.classList.contains('open')) {
      renderNotifDropdownContent();
    }
    if (typeof currentView !== 'undefined' && currentView === 'notification') {
      window.renderNotificationPortal(true);
    }
  } catch (e) {}
  finally {
    _isFetchingServerNotifs = false;
  }
}

function applyUnreadRedDots(list) {
  const hasUnread = Array.isArray(list) && list.some((n) => n && n.read !== true);
  const dot = document.getElementById('notif-unread-dot');
  const sideDot = document.getElementById('side-notif-dot');
  if (dot) {
    dot.style.setProperty('display', hasUnread ? 'block' : 'none', 'important');
  }
  if (sideDot) {
    sideDot.style.setProperty('display', hasUnread ? 'inline-block' : 'none', 'important');
  }
}

window.pushUniqueNotification = function ({
  eventId,
  title,
  message,
  createdAt = Date.now(),
  actionType = null,
  targetYear = null,
  bookId = null
}) {
  const list = loadRawNotifications();
  if (eventId && list.some((n) => n.eventId === eventId)) {
    return false;
  }
  list.unshift({
    id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    eventId: eventId || `EVT-${Date.now()}`,
    title: title,
    message: message,
    createdAt: createdAt,
    read: false,
    actionType: actionType,
    targetYear: targetYear,
    bookId: bookId
  });
  saveUserNotifications(list);
  applyUnreadRedDots(list);
  return true;
};

/* ================= MONTHLY END-OF-MONTH UPLOADER PAYOUT ENGINE ================= */
function formatMonthKeyFromDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function getEndOfMonthEndMs(monthKey) {
  const parts = String(monthKey || '').split('-');
  if (parts.length !== 2) return NaN;
  const year = parseInt(parts[0], 10);
  const monthIndex = parseInt(parts[1], 10) - 1;
  if (isNaN(year) || isNaN(monthIndex)) return NaN;
  return new Date(year, monthIndex + 1, 0, 23, 59, 59, 999).getTime();
}

function formatMonthLabel(monthKey) {
  const parts = String(monthKey || '').split('-');
  if (parts.length !== 2) return monthKey;
  const year = parseInt(parts[0], 10);
  const monthIndex = parseInt(parts[1], 10) - 1;
  const d = new Date(year, monthIndex, 1);
  if (isNaN(d.getTime())) return monthKey;
  return d.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
}

function processUploaderEndOfMonthPayouts(cleanUsernameLower, catalog, nowMs) {
  if (!cleanUsernameLower) return;
  const ledgerKey = `haraya_uploader_rentals_${cleanUsernameLower}`;
  const payoutsKey = `haraya_uploader_payouts_${cleanUsernameLower}`;

  const ownedBooks = (Array.isArray(catalog) ? catalog : []).filter((b) => {
    if (!b) return false;
    const owner = String(b.submittedByUsername || b.submittedBy || '')
      .replace(/^@+/, '')
      .trim()
      .toLowerCase();
    return owner === cleanUsernameLower;
  });

  let ledgerEntries = [];
  try {
    const raw = localStorage.getItem(ledgerKey);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) ledgerEntries = parsed;
  } catch (e) {
    ledgerEntries = [];
  }

  if (ownedBooks.length > 0 && typeof getOrders === 'function') {
    const seenEntryIds = new Set(
      ledgerEntries.map((e) => String((e && e.entryId) || '').toUpperCase())
    );
    const globalOrders = getOrders();
    if (Array.isArray(globalOrders)) {
      globalOrders.forEach((o) => {
        if (!o || !o.bookId) return;
        const matchedBook = ownedBooks.find((ob) =>
          typeof window.booksMatchId === 'function'
            ? window.booksMatchId(ob, o.bookId)
            : String(ob.bookId || ob.id).toUpperCase() === String(o.bookId).toUpperCase()
        );
        if (!matchedBook) return;
        const resolved =
          typeof window.resolveOrderTimestamps === 'function'
            ? window.resolveOrderTimestamps(o)
            : { startAt: o.startAt || (o.date ? new Date(o.date).getTime() : nowMs) };
        const rentedAtMs =
          typeof resolved.startAt === 'number' && !isNaN(resolved.startAt)
            ? resolved.startAt
            : nowMs;
        const cleanBkId =
          typeof getCleanBookId === 'function'
            ? getCleanBookId(matchedBook)
            : String(matchedBook.bookId || matchedBook.id).toUpperCase();
        const entryId = `${o.orderId || 'ORD'}_${cleanBkId}`.toUpperCase();
        if (!seenEntryIds.has(entryId)) {
          seenEntryIds.add(entryId);
          const amount = Number(o.totalAmount) || 0;
          const sysFee = Number((amount * 0.1).toFixed(2));
          const ownShare = Number((amount - sysFee).toFixed(2));
          ledgerEntries.push({
            entryId: entryId,
            orderId: o.orderId || 'ORD',
            bookId: cleanBkId,
            title: matchedBook.title || 'Uploaded Book',
            duration: o.duration || '',
            renterUsername: String(o.username || 'reader').replace(/^@+/, '').trim(),
            rentedAt: rentedAtMs,
            monthKey: formatMonthKeyFromDate(new Date(rentedAtMs)),
            rentalAmount: amount,
            systemFee: sysFee,
            ownerShare: ownShare,
            payoutStatus: 'PENDING_END_OF_MONTH'
          });
        }
      });
    }
  }

  if (ledgerEntries.length === 0) return;

  const byMonth = new Map();
  ledgerEntries.forEach((entry) => {
    if (!entry) return;
    const mKey = entry.monthKey || formatMonthKeyFromDate(new Date(entry.rentedAt || nowMs));
    if (!byMonth.has(mKey)) byMonth.set(mKey, []);
    byMonth.get(mKey).push(entry);
  });

  let payoutsHistory = [];
  try {
    const rawP = localStorage.getItem(payoutsKey);
    const parsedP = rawP ? JSON.parse(rawP) : [];
    if (Array.isArray(parsedP)) payoutsHistory = parsedP;
  } catch (e) {
    payoutsHistory = [];
  }

  const paidMonthKeys = new Set(payoutsHistory.map((p) => String((p && p.monthKey) || '')));
  let ledgerUpdated = false;
  let payoutsUpdated = false;

  byMonth.forEach((monthEntries, mKey) => {
    const monthEndMs = getEndOfMonthEndMs(mKey);
    if (isNaN(monthEndMs)) return;
    const hasMonthEnded = nowMs > monthEndMs;
    if (!hasMonthEnded) return;

    const validRentals = monthEntries.filter((e) => (Number(e.rentalAmount) || 0) >= 0);
    if (validRentals.length === 0) return;

    const grossTotal = Number(
      validRentals.reduce((sum, e) => sum + (Number(e.rentalAmount) || 0), 0).toFixed(2)
    );
    const systemFeeTotal = Number((grossTotal * 0.1).toFixed(2));
    const payoutTotal = Number((grossTotal - systemFeeTotal).toFixed(2));

    if (!paidMonthKeys.has(mKey)) {
      paidMonthKeys.add(mKey);
      payoutsUpdated = true;
      payoutsHistory.unshift({
        payoutId: `PAYOUT-${mKey}-${cleanUsernameLower.toUpperCase()}`,
        monthKey: mKey,
        monthLabel: formatMonthLabel(mKey),
        rentalCount: validRentals.length,
        grossRentalAmount: grossTotal,
        systemFeeAmount: systemFeeTotal,
        payoutAmount: payoutTotal,
        paidAt: monthEndMs,
        status: 'PAID_END_OF_MONTH'
      });

      pushUniqueNotification({
        eventId: `MONTHLY_PAYOUT_${cleanUsernameLower}_${mKey}`,
        title: `End-of-Month Rental Payout Received (${formatMonthLabel(mKey)})`,
        message: `Your end-of-month payout for ${formatMonthLabel(mKey)} has been processed for ${validRentals.length} rental${validRentals.length === 1 ? '' : 's'} (Total Rentals: ₱${grossTotal.toFixed(2)}). You receive 90%: ₱${payoutTotal.toFixed(2)} (10% system fee: ₱${systemFeeTotal.toFixed(2)}).`,
        createdAt: monthEndMs
      });
    }

    monthEntries.forEach((entry) => {
      if (entry.payoutStatus !== 'PAID_END_OF_MONTH') {
        entry.payoutStatus = 'PAID_END_OF_MONTH';
        entry.payoutMonthKey = mKey;
        ledgerUpdated = true;
      }
    });
  });

  if (ledgerUpdated) {
    try {
      localStorage.setItem(ledgerKey, JSON.stringify(ledgerEntries));
    } catch (e) {}
  }
  if (payoutsUpdated) {
    try {
      localStorage.setItem(payoutsKey, JSON.stringify(payoutsHistory));
    } catch (e) {}
  }
}

/* ================= ANNUAL ACCOUNT RE-ACTIVATION & 3-DAY MARGIN LOGIC ================= */
function getAnnualActivationInfo() {
  const userRecord = getCurrentUserSignupRecord();
  const now = new Date();
  const DAY_MS = 86400000;
  const rawSignup = (userRecord && (userRecord.signupDate || userRecord.createdAt)) || '';
  const signupDate = rawSignup ? new Date(rawSignup) : new Date();
  const signupYear = isNaN(signupDate.getTime()) ? now.getFullYear() : signupDate.getFullYear();

  let state = { lastActivatedYear: signupYear, history: [] };
  try {
    const saved = localStorage.getItem(getActivationStateKey());
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.lastActivatedYear === 'number') {
        state = {
          ...parsed,
          lastActivatedYear: Math.max(parsed.lastActivatedYear, signupYear)
        };
      }
    } else {
      localStorage.setItem(getActivationStateKey(), JSON.stringify(state));
    }
  } catch (e) {}

  if (userRecord && typeof userRecord.lastActivatedYear === 'number') {
    state.lastActivatedYear = Math.max(state.lastActivatedYear, userRecord.lastActivatedYear);
  }

  const targetYear = state.lastActivatedYear + 1;
  const anniversaryDate = new Date(
    targetYear,
    signupDate.getMonth(),
    signupDate.getDate(),
    23,
    59,
    59
  );
  const diffDays = Math.ceil((anniversaryDate.getTime() - now.getTime()) / DAY_MS);

  return {
    userRecord,
    signupDate,
    state,
    targetYear,
    anniversaryDate,
    diffDays,
    isWithinOneWeekBefore: diffDays >= 0 && diffDays <= 7,
    isInThreeDayGraceMargin: diffDays < 0 && diffDays >= -3,
    isExpiredPastThreeDayMargin: diffDays < -3
  };
}

async function autoDeleteExpiredAccount() {
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  if (!username) return;
  const cleanUser = username.replace(/^@+/, '');
  const norm = cleanUser.replace(/_/g, ' ').toLowerCase();
  const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
  const userRecord = getCurrentUserSignupRecord() || {};
  const deactivatedIso = new Date().toISOString();

  const matchesTargetUser = (u) => {
    if (!u) return false;
    const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
    if (currentCustId && uId && uId === currentCustId) return true;
    if (!u.username) return false;
    const uClean = String(u.username).replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
    return uClean === norm;
  };

  try {
    const deletedList = JSON.parse(localStorage.getItem('haraya_deleted_accounts') || '[]');
    const resolvedCustId =
      userRecord.customerId ||
      userRecord.userId ||
      sessionStorage.getItem('loggedInCustomerId') ||
      '';
    const alreadyArchived = deletedList.some((d) => {
      if (!d) return false;
      const dId = String(d.customerId || d.userId || '').trim().toUpperCase();
      if (resolvedCustId && dId) return dId === String(resolvedCustId).toUpperCase();
      return matchesTargetUser(d);
    });
    if (!alreadyArchived) {
      deletedList.push({
        ...userRecord,
        customerId: resolvedCustId,
        username: userRecord.username || cleanUser,
        password: userRecord.password || '',
        firstName: userRecord.firstName || sessionStorage.getItem('loggedInFirstName') || '',
        lastName: userRecord.lastName || sessionStorage.getItem('loggedInLastName') || '',
        gender: userRecord.gender || sessionStorage.getItem('loggedInGender') || 'Not Specified',
        dob: userRecord.dob || sessionStorage.getItem('loggedInDOB') || '',
        age: userRecord.age || sessionStorage.getItem('verifiedAge') || '',
        ageGroup: userRecord.ageGroup || sessionStorage.getItem('ageGroup') || '',
        accountChoice: userRecord.accountChoice || sessionStorage.getItem('accountChoice') || '',
        accountType: userRecord.accountType || sessionStorage.getItem('loggedInAccountType') || '',
        idType: userRecord.idType || sessionStorage.getItem('loggedInIdType') || 'Valid ID',
        signupDate: userRecord.signupDate || userRecord.createdAt || sessionStorage.getItem('loggedInSignupDate') || '',
        createdAt: userRecord.createdAt || userRecord.signupDate || sessionStorage.getItem('loggedInSignupDate') || '',
        accountStatus: 'NOT_ACTIVATED',
        isActivated: false,
        deletedAt: deactivatedIso,
        deactivatedAt: deactivatedIso,
        reason: 'FAILED_ANNUAL_REACTIVATION'
      });
      localStorage.setItem('haraya_deleted_accounts', JSON.stringify(deletedList));
    }
  } catch (e) {}

  ['haraya_registered_users', 'haraya_user_profiles'].forEach((storageKey) => {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(list)) return;
      const remaining = list.filter((u) => !matchesTargetUser(u));
      localStorage.setItem(storageKey, JSON.stringify(remaining));
    } catch (e) {}
  });

  if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
    const remainingStore = getRegisteredUsers().filter((u) => !matchesTargetUser(u));
    await saveRegisteredUsers(remainingStore);
  }

  const userVariants = Array.from(
    new Set([username, cleanUser, username.toLowerCase(), cleanUser.toLowerCase(), `@${cleanUser.toLowerCase()}`])
  ).filter(Boolean);
  userVariants.forEach((v) => {
    try {
      localStorage.removeItem(`haraya_lib_${v}`);
      localStorage.removeItem(`haraya_notifs_v2_${v}`);
      localStorage.removeItem(`haraya_annual_activation_${v}`);
      localStorage.removeItem(`haraya_known_books_${v}`);
    } catch (e) {}
  });

  sessionStorage.clear();
  alert('Your account has been automatically deleted due to failing to reactivate it within the 3-day grace period. You may sign up again using your information to create a new account.');
  window.location.href = '../main/login.html';
}

// Evaluates all 5 notification rules + monthly uploader payouts
window.evaluateSystemNotifications = function () {
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  if (!username) return;
  const now = Date.now();
  const DAY_MS = 86400000;
  const actInfo = getAnnualActivationInfo();
  const userRecord = actInfo.userRecord;

  if (actInfo.diffDays > 7) {
    const existingList = loadRawNotifications();
    const cleaned = existingList.filter((n) => !String(n.eventId || '').startsWith('REACTIVATION_'));
    if (cleaned.length !== existingList.length) {
      saveUserNotifications(cleaned);
    }
  }

  if (actInfo.isExpiredPastThreeDayMargin) {
    autoDeleteExpiredAccount();
    return;
  }

  // RULE 5: Welcome Greeting for New User
  const signupTime = actInfo.signupDate.getTime();
  const displayFirstName =
    (userRecord && userRecord.firstName) ||
    sessionStorage.getItem('loggedInFirstName') ||
    username;
  pushUniqueNotification({
    eventId: `WELCOME_${username.toLowerCase()}`,
    title: `Welcome to Haraya Aklatan, ${displayFirstName}!`,
    message: 'Your account has been verified and activated. Enjoy exploring our Philippine literary collection.',
    createdAt: isNaN(signupTime) ? now : signupTime
  });

  // RULE 4: Annual Account Re-Activation (1 Week Before + 3-Day Grace Margin)
  const annivReadable = actInfo.anniversaryDate.toLocaleDateString('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  if (actInfo.isWithinOneWeekBefore) {
    const deadlineDate = new Date(actInfo.anniversaryDate.getTime() + 3 * DAY_MS);
    const deadlineReadable = deadlineDate.toLocaleDateString('en-PH', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    pushUniqueNotification({
      eventId: `REACTIVATION_NOTICE_${username.toLowerCase()}_${actInfo.targetYear}`,
      title: 'Mandatory Annual Account Re-Activation Form Available',
      message: `Your 1-year account anniversary is on ${annivReadable} (${actInfo.diffDays === 0 ? 'Today' : `in ${actInfo.diffDays} day${actInfo.diffDays === 1 ? '' : 's'}`}). Click this notification to answer the Annual Activation Form. You have until ${deadlineReadable} (3-day grace margin) before automatic account deletion.`,
      createdAt: now,
      actionType: 'OPEN_ACTIVATION_FORM',
      targetYear: actInfo.targetYear
    });
  } else if (actInfo.isInThreeDayGraceMargin) {
    const graceDaysLeft = 3 + actInfo.diffDays;
    pushUniqueNotification({
      eventId: `REACTIVATION_GRACE_${username.toLowerCase()}_${actInfo.targetYear}_${graceDaysLeft}`,
      title: `⚠️ Urgent: ${graceDaysLeft} Day${graceDaysLeft === 1 ? '' : 's'} Left in 3-Day Re-Activation Margin`,
      message: `Your account anniversary (${annivReadable}) has passed! Please click here and complete the Annual Re-Activation Form within ${graceDaysLeft} day${graceDaysLeft === 1 ? '' : 's'} to prevent automatic account deletion.`,
      createdAt: now,
      actionType: 'OPEN_ACTIVATION_FORM',
      targetYear: actInfo.targetYear
    });
  }

  // RULE 2: 1 Day (24 Hours) Before Exact Rental Due Date & Time (with One-Click Renewal)
  const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
  const myCustId = String(
    (userRecord && (userRecord.customerId || userRecord.userId)) ||
    sessionStorage.getItem('loggedInCustomerId') ||
    ''
  ).trim().toUpperCase();
  const myUserLower = username.replace(/^@+/, '').toLowerCase();
  const rentalPool = new Map();

  const localRentals =
    typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)
      ? userLib.rentals
      : [];
  localRentals.forEach((r) => {
    if (!r || !r.expiresAt || r.finished) return;
    const key = String(r.orderId || `${r.bookId}_${r.expiresAt}`).toUpperCase();
    rentalPool.set(key, {
      orderId: r.orderId || '',
      bookId: r.bookId,
      duration: r.duration || '',
      startAt: r.startAt || null,
      expiresAt: r.expiresAt
    });
  });

  const globalOrders = typeof getOrders === 'function' ? getOrders() : [];
  if (Array.isArray(globalOrders)) {
    globalOrders.forEach((o) => {
      if (!o || !o.bookId) return;
      const oCust = String(o.customerId || '').trim().toUpperCase();
      const oUser = String(o.username || '').replace(/^@+/, '').trim().toLowerCase();
      const belongsToMe = myCustId ? oCust === myCustId : (oUser && oUser === myUserLower);
      if (!belongsToMe) return;
      const resolved =
        typeof window.resolveOrderTimestamps === 'function'
          ? window.resolveOrderTimestamps(o)
          : { startAt: o.startAt || null, expiresAt: o.expiresAt || null };
      if (typeof resolved.expiresAt !== 'number' || isNaN(resolved.expiresAt)) return;
      const key = String(o.orderId || `${o.bookId}_${resolved.expiresAt}`).toUpperCase();
      if (!rentalPool.has(key)) {
        rentalPool.set(key, {
          orderId: o.orderId || '',
          bookId: o.bookId,
          duration: o.duration || '',
          startAt: resolved.startAt,
          expiresAt: resolved.expiresAt
        });
      }
    });
  }

  rentalPool.forEach((r, uniqueRentalKey) => {
    const notifyAt = r.expiresAt - DAY_MS;
    if (now >= notifyAt && now < r.expiresAt) {
      const matchedBook = catalog.find((b) =>
        typeof window.booksMatchId === 'function'
          ? window.booksMatchId(b, r.bookId)
          : String(b.bookId || b.id) === String(r.bookId)
      );
      const bookTitle = matchedBook ? matchedBook.title : `Book (${r.bookId})`;
      const dueReadable =
        typeof window.formatLocalDateTime === 'function'
          ? window.formatLocalDateTime(r.expiresAt)
          : new Date(r.expiresAt).toLocaleString('en-PH', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
              hour12: true
            });
      pushUniqueNotification({
        eventId: `RENTAL_EXPIRING_1DAY_${uniqueRentalKey}`,
        title: 'The Book Will Expire Soon',
        message: `Your ${r.duration ? `${r.duration} ` : ''}rental for "${bookTitle}" will expire in 1 day (Due: ${dueReadable}). Click to renew now before it moves to Expired Rentals.`,
        createdAt: Math.max(r.startAt || 0, notifyAt),
        actionType: 'RENEW_RENTAL',
        bookId: r.bookId
      });
    }
  });

  // RULE 3: New Upload of Books
  if (catalog.length > 0) {
    const knownKey = getKnownBooksKey();
    let knownBookIds = null;
    try {
      const savedKnown = localStorage.getItem(knownKey);
      if (savedKnown) knownBookIds = JSON.parse(savedKnown);
    } catch (e) {}
    const currentIds = catalog.map((b) => String(b.bookId || b.id).toUpperCase());
    if (!Array.isArray(knownBookIds)) {
      try {
        localStorage.setItem(knownKey, JSON.stringify(currentIds));
      } catch (e) {}
    } else {
      const knownSet = new Set(knownBookIds.map((id) => String(id).toUpperCase()));
      const newlyUploaded = catalog.filter(
        (b) => !knownSet.has(String(b.bookId || b.id).toUpperCase())
      );
      newlyUploaded.forEach((newBook) => {
        if (typeof isAllowedForAge === 'function' && !isAllowedForAge(newBook)) return;
        const bkKey = String(newBook.bookId || newBook.id).toUpperCase();
        pushUniqueNotification({
          eventId: `NEW_BOOK_UPLOAD_${bkKey}`,
          title: 'New Book Uploaded',
          message: `"${newBook.title}" by ${newBook.author || 'Unknown Author'} (${newBook.genre || newBook.category || 'General'}) is now available in the collection!`,
          createdAt: now
        });
      });
      if (newlyUploaded.length > 0) {
        try {
          localStorage.setItem(
            knownKey,
            JSON.stringify(Array.from(new Set([...knownBookIds, ...currentIds])))
          );
        } catch (e) {}
      }
    }
  }

  // MONTHLY END-OF-MONTH PAYOUT CHECK FOR CUSTOMER-UPLOADER RENTALS
  processUploaderEndOfMonthPayouts(myUserLower, catalog, now);
};

/* ================= INTERACTIVE ANNUAL ACTIVATION FORM MODAL ================= */
function ensureActivationModalDOM() {
  if (document.getElementById('annual-activation-modal')) return;
  const modal = document.createElement('div');
  modal.id = 'annual-activation-modal';
  modal.className = 'tx-modal-overlay';
  document.body.appendChild(modal);
}

window.openAnnualActivationFormModal = function (requestedTargetYear) {
  ensureActivationModalDOM();
  const actInfo = getAnnualActivationInfo();
  const cust =
    typeof getCheckoutCustomerInfo === 'function'
      ? getCheckoutCustomerInfo()
      : {
          customerId: 'CUST-100001',
          fullName: 'Verified Customer',
          username: sessionStorage.getItem('loggedInUser') || ''
        };
  const modal = document.getElementById('annual-activation-modal');
  const alreadyActivatedForCycle =
    requestedTargetYear && actInfo.state.lastActivatedYear >= requestedTargetYear;
  const nextAnnivReadable = actInfo.anniversaryDate.toLocaleDateString('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  if (alreadyActivatedForCycle) {
    modal.innerHTML = `
      <div class="tx-modal-box" onclick="event.stopPropagation()">
        <div class="final-receipt-ticket" style="text-align: center;">
          <div class="receipt-check-badge">✓</div>
          <h3 style="color: var(--accent-primary); font-size: 1.25rem; margin-bottom: 8px;">Account Already Activated</h3>
          <p style="font-size: 0.88rem; color: var(--text-cream); line-height: 1.5; margin-bottom: 14px;">
            You have already answered and submitted the Annual Account Re-Activation Form for this cycle. Your account is active and verified until <strong>${nextAnnivReadable}</strong>.
          </p>
          <button type="button" class="form-btn" onclick="closeAnnualActivationModal()">Close</button>
        </div>
      </div>
    `;
    modal.classList.add('open');
    return;
  }

  const renewTargetYear = requestedTargetYear || actInfo.targetYear;
  const validUntilDate = new Date(
    renewTargetYear + 1,
    actInfo.signupDate.getMonth(),
    actInfo.signupDate.getDate()
  ).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });

  modal.innerHTML = `
    <div class="tx-modal-box" onclick="event.stopPropagation()">
      <div class="portal-box" style="border: 1px solid var(--accent-primary);">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-brown); padding-bottom:10px; margin-bottom:14px;">
          <div>
            <div style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:1px; font-weight:700;">Mandatory Annual Verification</div>
            <h3 style="color:var(--accent-primary); font-size:1.3rem;">Annual Account Re-Activation Form</h3>
          </div>
          <button type="button" class="close-nav-btn" onclick="closeAnnualActivationModal()">×</button>
        </div>
        <p style="font-size:0.84rem; color:#d8d3c8; line-height:1.5; margin-bottom:16px;">
          Complete this form to renew and activate your Haraya Aklatan account for <strong>1 additional year</strong> (valid through <strong>${validUntilDate}</strong>). Accounts not reactivated within 3 days after their anniversary date are automatically deleted.
        </p>
        <form id="annual-reactivation-form" onsubmit="submitAnnualActivationForm(event, ${renewTargetYear})">
          <div class="summary-row" style="margin-bottom:8px;">
            <span class="summary-label">Customer ID</span>
            <span class="summary-value" style="font-family:monospace;">${escapeNotifHTML(cust.customerId)}</span>
          </div>
          <div class="summary-row" style="margin-bottom:14px;">
            <span class="summary-label">Username</span>
            <span class="summary-value" style="font-family:monospace;">${escapeNotifHTML(cust.username)}</span>
          </div>
          <div class="input-group" style="margin-bottom:12px;">
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:4px;">Confirm Full Name (First & Last Name)</label>
            <input type="text" id="reactivate-fullname" required value="${escapeNotifAttr(cust.fullName)}"
              style="width:100%; padding:10px 12px; background:var(--bg-input); border:1px solid var(--border-brown); border-radius:6px; color:var(--text-cream); font-family:'Montserrat',sans-serif;">
          </div>
          <div class="input-group" style="margin-bottom:12px;">
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:4px;">Submitted Valid ID Type on File</label>
            <select id="reactivate-idtype" required
              style="width:100%; padding:10px 12px; background:var(--bg-input); border:1px solid var(--border-brown); border-radius:6px; color:var(--text-cream); font-family:'Montserrat',sans-serif;">
              <option value="PhilSys National ID">PhilSys National ID</option>
              <option value="Philippine Passport">Philippine Passport</option>
              <option value="Driver's License">Driver's License (LTO)</option>
              <option value="UMID">UMID / SSS / GSIS</option>
              <option value="PRC ID">PRC ID</option>
              <option value="Postal ID">Postal ID</option>
              <option value="School ID">School ID</option>
              <option value="Minor + Guardian Credentials">Minor + Guardian Credentials</option>
            </select>
          </div>
          <div class="input-group" style="margin-bottom:12px;">
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:4px;">Will you continue using Haraya Aklatan for the upcoming year?</label>
            <select id="reactivate-intent" required
              style="width:100%; padding:10px 12px; background:var(--bg-input); border:1px solid var(--border-brown); border-radius:6px; color:var(--text-cream); font-family:'Montserrat',sans-serif;">
              <option value="Yes, activate my account for another year">Yes, activate my account for 1 more year</option>
            </select>
          </div>
          <div class="input-group" style="margin-bottom:14px;">
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:4px;">Confirm Account Password</label>
            <input type="password" id="reactivate-password" required placeholder="Enter your current password to verify"
              style="width:100%; padding:10px 12px; background:var(--bg-input); border:1px solid var(--border-brown); border-radius:6px; color:var(--text-cream); font-family:'Montserrat',sans-serif;">
          </div>
          <label class="checkbox-container" style="margin-bottom:12px;">
            <input type="checkbox" id="reactivate-confirm-check" required>
            <span>I confirm that my personal details remain accurate and request account activation for 1 additional year.</span>
          </label>
          <div id="reactivate-form-error" class="error-msg" style="min-height:18px; margin-bottom:8px;"></div>
          <div class="book-action-row">
            <button type="button" class="form-btn secondary" onclick="closeAnnualActivationModal()">Cancel</button>
            <button type="submit" class="form-btn">Submit & Activate for 1 Year</button>
          </div>
        </form>
      </div>
    </div>
  `;
  modal.classList.add('open');
};

window.closeAnnualActivationModal = function () {
  const modal = document.getElementById('annual-activation-modal');
  if (modal) modal.classList.remove('open');
};

window.submitAnnualActivationForm = async function (event, renewTargetYear) {
  if (event) event.preventDefault();
  const userRecord = getCurrentUserSignupRecord();
  const enteredPw = (document.getElementById('reactivate-password').value || '').trim();
  const fullNameInput = (document.getElementById('reactivate-fullname').value || '').trim();
  const idTypeInput = document.getElementById('reactivate-idtype').value;
  const errEl = document.getElementById('reactivate-form-error');

  if (userRecord && userRecord.password && enteredPw !== userRecord.password) {
    errEl.innerText = 'Incorrect account password. Please enter your valid password.';
    return;
  }

  const actInfo = getAnnualActivationInfo();
  const newActivatedYear = Math.max(renewTargetYear || actInfo.targetYear, new Date().getFullYear());
  const nowIso = new Date().toISOString();
  const updatedState = {
    lastActivatedYear: newActivatedYear,
    history: [
      ...(actInfo.state.history || []),
      {
        activatedAt: nowIso,
        forYear: newActivatedYear,
        confirmedName: fullNameInput,
        idType: idTypeInput
      }
    ]
  };
  try {
    localStorage.setItem(getActivationStateKey(), JSON.stringify(updatedState));
  } catch (e) {}

  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  const currentCustId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
  const norm = username.replace(/^@+/, '').replace(/_/g, ' ').toLowerCase();

  const markActivated = (u) => {
    if (!u) return u;
    const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
    const uClean = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
    const isMatch = currentCustId ? (uId === currentCustId) : (uClean === norm);
    if (!isMatch) return u;
    return {
      ...u,
      accountStatus: 'ACTIVATED',
      isActivated: true,
      lastActivatedYear: newActivatedYear,
      lastActivatedAt: nowIso,
      deactivatedAt: ''
    };
  };

  ['haraya_registered_users', 'haraya_user_profiles'].forEach((storageKey) => {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(list)) {
        localStorage.setItem(storageKey, JSON.stringify(list.map(markActivated)));
      }
    } catch (e) {}
  });

  if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
    await saveRegisteredUsers(getRegisteredUsers().map(markActivated));
  }

  const nextAnniversary = new Date(
    newActivatedYear + 1,
    actInfo.signupDate.getMonth(),
    actInfo.signupDate.getDate()
  ).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });

  const list = loadRawNotifications().map((n) => {
    if (n.actionType === 'OPEN_ACTIVATION_FORM') {
      return { ...n, read: true, answered: true };
    }
    return n;
  });
  saveUserNotifications(list);

  pushUniqueNotification({
    eventId: `REACTIVATION_COMPLETED_${username.toLowerCase()}_${newActivatedYear}`,
    title: 'Annual Account Re-Activation Confirmed ✓',
    message: `You have successfully answered the Annual Re-Activation Form. Your account is now activated for 1 additional year (valid until ${nextAnniversary}).`,
    createdAt: Date.now(),
    actionType: 'OPEN_ACTIVATION_FORM',
    targetYear: newActivatedYear
  });

  closeAnnualActivationModal();
  updateNotifBadge();
  if (typeof currentView !== 'undefined' && currentView === 'notification') {
    renderNotificationPortal(true);
  }
};

/* ================= NOTIFICATION DROPDOWN & PORTAL UI ================= */
window.getUserNotifications = function (skipServerSync = false) {
  window.evaluateSystemNotifications();
  if (!skipServerSync) {
    syncServerNotificationsForUser();
  }
  return loadRawNotifications().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

window.updateNotifBadge = function () {
  const list = window.getUserNotifications();
  applyUnreadRedDots(list);
};

window.markAllNotificationsRead = function (event) {
  if (event) event.stopPropagation();
  const list = loadRawNotifications().map((n) => ({ ...n, read: true }));
  saveUserNotifications(list);
  applyUnreadRedDots(list);
  const drop = document.getElementById('notif-dropdown');
  if (drop && drop.classList.contains('open')) {
    renderNotifDropdownContent();
  }
  if (typeof currentView !== 'undefined' && currentView === 'notification') {
    window.renderNotificationPortal(true);
  }
};

window.handleNotificationClick = function (notifId) {
  const list = loadRawNotifications();
  const target = list.find((n) => String(n.id) === String(notifId));
  if (!target) return;

  const updated = list.map((n) =>
    String(n.id) === String(notifId) ? { ...n, read: true } : n
  );
  saveUserNotifications(updated);
  applyUnreadRedDots(updated);

  const drop = document.getElementById('notif-dropdown');
  if (drop) drop.classList.remove('open');

  if (target.actionType === 'OPEN_ACTIVATION_FORM') {
    window.openAnnualActivationFormModal(target.targetYear);
    return;
  }

  if (target.actionType === 'RENEW_RENTAL' && target.bookId && typeof window.quickRenewRental === 'function') {
    window.quickRenewRental(target.bookId);
    return;
  }

  if (typeof currentView !== 'undefined' && currentView === 'notification') {
    window.renderNotificationPortal(true);
  }
};

function renderNotifDropdownContent() {
  const drop = document.getElementById('notif-dropdown');
  if (!drop) return;
  const notifs = window.getUserNotifications(true);
  const preview = notifs.slice(0, 6);

  drop.innerHTML = `
    <div class="dropdown-header">
      <span>Notifications</span>
      ${notifs.some((n) => !n.read)
        ? `<button type="button" class="dropdown-link-btn" onclick="markAllNotificationsRead(event)">Mark all read</button>`
        : ''}
    </div>
    <div class="dropdown-body">
      ${preview.length === 0
        ? `<div class="dropdown-empty">No notifications yet.</div>`
        : preview
            .map((n) => {
              const safeId = escapeNotifAttr(n.id);
              const showRenew = n.actionType === 'RENEW_RENTAL' && n.bookId;
              return `
                <div class="notif-mini-item ${n.read ? '' : 'unread'}" onclick="handleNotificationClick('${safeId}')">
                  <div class="notif-mini-title">${escapeNotifHTML(n.title)}</div>
                  <div class="notif-mini-msg">${escapeNotifHTML(n.message)}</div>
                  <div class="notif-mini-time">${formatNotificationTime(n.createdAt)}</div>
                  ${showRenew
                    ? `<div class="notif-renew-row">
                        <button type="button" class="renew-quick-btn" onclick="quickRenewRental('${escapeNotifAttr(n.bookId)}', event)">Renew Rental ↻</button>
                      </div>`
                    : ''}
                </div>
              `;
            })
            .join('')}
    </div>
    <div class="dropdown-footer">
      <button type="button" class="form-btn" style="margin-top:0; padding:7px 12px; font-size:0.78rem;"
        onclick="document.getElementById('notif-dropdown').classList.remove('open'); navigateTo('notification', false);">
        View All Notifications
      </button>
    </div>
  `;
}

window.toggleNotifDropdown = function (event) {
  if (event) event.stopPropagation();
  const profDrop = document.getElementById('profile-dropdown');
  if (profDrop) profDrop.classList.remove('open');
  const drop = document.getElementById('notif-dropdown');
  if (!drop) return;
  const willOpen = !drop.classList.contains('open');
  if (willOpen) {
    renderNotifDropdownContent();
    drop.classList.add('open');
    syncServerNotificationsForUser();
  } else {
    drop.classList.remove('open');
  }
};

window.renderNotificationPortal = function (skipServerSync = false) {
  const container = document.getElementById('dynamic-content');
  if (!container) return;
  if (!skipServerSync) {
    syncServerNotificationsForUser();
  }
  const notifs = window.getUserNotifications(true);
  const unreadCount = notifs.filter((n) => !n.read).length;
  applyUnreadRedDots(notifs);

  container.innerHTML = `
    <div class="section-header-row" style="margin-top: 8px;">
      <div class="section-title-group">
        <div class="section-heading">Notifications</div>
        <div class="section-subtitle">${unreadCount} unread</div>
      </div>
      ${unreadCount > 0
        ? `<div class="section-controls">
            <button type="button" class="wishlist-select-toggle-btn" onclick="markAllNotificationsRead(event)">Mark All as Read</button>
          </div>`
        : ''}
    </div>
    ${notifs.length === 0
      ? `<p style="color:#bfa181; padding:24px 0;">You have no notifications yet.</p>`
      : `<div class="portal-card-list">
          ${notifs
            .map((n) => {
              const safeId = escapeNotifAttr(n.id);
              const showRenew = n.actionType === 'RENEW_RENTAL' && n.bookId;
              const showActivate = n.actionType === 'OPEN_ACTIVATION_FORM';
              return `
                <div class="portal-notif-card ${n.read ? '' : 'unread'}" style="cursor:pointer;" onclick="handleNotificationClick('${safeId}')">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:6px;">
                    <strong style="font-size:0.96rem; color:var(--text-cream);">${escapeNotifHTML(n.title)}</strong>
                    <span style="font-size:0.74rem; color:var(--text-muted);">${formatNotificationTime(n.createdAt)}</span>
                  </div>
                  <p style="font-size:0.84rem; color:#d8d3c8; line-height:1.5;">${escapeNotifHTML(n.message)}</p>
                  ${showRenew
                    ? `<div class="notif-renew-row">
                        <button type="button" class="renew-quick-btn" onclick="quickRenewRental('${escapeNotifAttr(n.bookId)}', event)">Renew Rental ↻</button>
                      </div>`
                    : ''}
                  ${showActivate
                    ? `<div class="notif-renew-row">
                        <button type="button" class="renew-quick-btn" onclick="event.stopPropagation(); openAnnualActivationFormModal(${Number(n.targetYear) || ''});">Open Re-Activation Form</button>
                      </div>`
                    : ''}
                </div>
              `;
            })
            .join('')}
        </div>`}
  `;
};

window.addEventListener('DOMContentLoaded', () => {
  window.updateNotifBadge();
});

window.addEventListener('storage', (e) => {
  if (e && e.key && String(e.key).startsWith('haraya_notifs_v2_')) {
    window.updateNotifBadge();
  }
});

window.addEventListener('harayaDataSynced', () => {
  syncServerNotificationsForUser();
});
