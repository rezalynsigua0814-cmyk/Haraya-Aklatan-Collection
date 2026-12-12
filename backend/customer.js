// backend/customer.js
// Permanent Customer Database (No Manual Deletion)
// Preserves all Activated and Not Activated customer records, including
// separate rows when a customer re-registers with a new Customer ID.

let customerSearchQuery = '';
let customerStatusFilter = 'ALL'; // 'ALL' | 'ACTIVE' | 'INACTIVE'
let customerAccountTypeFilter = 'ALL'; // 'ALL' | 'ADULT' | 'MINOR' | 'MINOR_GUARDIAN'

(function injectBackendCustomerModalStyles() {
  if (document.getElementById('backend-customer-modal-styles')) return;
  const style = document.createElement('style');
  style.id = 'backend-customer-modal-styles';
  style.textContent = `
    .dev-modal-card {
      width: min(1040px, 96vw);
      max-width: 1040px;
      max-height: 94vh;
      scrollbar-width: thin;
      scrollbar-color: var(--border-brown) rgba(18, 14, 11, 0.95);
    }
    .dev-modal-card:has(.cust-modal-hero) {
      width: min(1140px, 94vw);
      max-width: 1140px;
      padding: 20px 24px;
    }
    .dev-modal-card::-webkit-scrollbar { width: 8px; }
    .dev-modal-card::-webkit-scrollbar-track { background: rgba(18, 14, 11, 0.95); border-radius: 8px; }
    .dev-modal-card::-webkit-scrollbar-thumb { background: var(--border-brown); border-radius: 8px; }

    .dev-modal-card .close-nav-btn {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      background: rgba(38, 29, 23, 0.95);
      border: 1px solid var(--border-brown);
      color: var(--text-cream);
      font-size: 1.2rem;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .dev-modal-card .close-nav-btn:hover { background: var(--btn-brown-hover); border-color: var(--text-cream); }

    .cust-toolbar-title-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .cust-summary-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .cust-summary-pill.active { background: rgba(75, 181, 67, 0.14); border: 1px solid var(--status-ok); color: #7ee276; }
    .cust-summary-pill.inactive { background: rgba(217, 83, 79, 0.16); border: 1px solid var(--status-err); color: #ff9c99; }

    .cust-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      text-transform: uppercase;
      letter-spacing: 0.45px;
    }
    .cust-status-pill.active { background: rgba(75, 181, 67, 0.16); border: 1px solid var(--status-ok); color: #7ee276; }
    .cust-status-pill.inactive { background: rgba(217, 83, 79, 0.18); border: 1px solid var(--status-err); color: #ff9c99; }
    .cust-status-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .cust-status-pill.active .cust-status-dot { background: #7ee276; box-shadow: 0 0 6px rgba(126, 226, 118, 0.85); }
    .cust-status-pill.inactive .cust-status-dot { background: #ff7b77; box-shadow: 0 0 6px rgba(255, 123, 119, 0.8); }
    .cust-status-sub { font-size: 0.7rem; color: var(--text-muted); margin-top: 4px; white-space: nowrap; }

    .dev-table tr.cust-row-inactive td { background: rgba(54, 20, 20, 0.14); }
    .dev-table tr.cust-row-inactive:hover td { background: rgba(72, 26, 26, 0.28); }
    .dev-table th.cust-fixed-col-end,
    .dev-table td.cust-fixed-col-end { padding-right: 22px; }
    .dev-table th.cust-mutable-col-start,
    .dev-table td.cust-mutable-col-start { border-left: 2px solid var(--border-brown); padding-left: 22px; }
    .dev-table th.cust-mutable-col,
    .dev-table td.cust-mutable-col { background: rgba(28, 21, 16, 0.28); }
    .dev-table tr:hover td.cust-mutable-col { background: rgba(48, 36, 28, 0.55); }

    .cust-modal-hero {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
      background: rgba(26, 20, 16, 0.95);
      border: 1px solid var(--border-brown);
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 14px;
    }
    .cust-hero-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
    .cust-hero-avatar {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      border: 1.5px solid var(--border-brown);
      background: rgba(16, 13, 11, 0.95);
      color: var(--text-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }
    .cust-hero-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .cust-hero-identity { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
    .cust-hero-name { font-size: 1.2rem; font-weight: 700; color: var(--text-cream); line-height: 1.2; }
    .cust-hero-sub {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 0.8rem;
      color: var(--text-muted);
      font-family: monospace;
    }

    .cust-sections-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 14px;
      align-items: stretch;
    }
    .cust-sections-grid .cust-info-section { margin-bottom: 0; }
    @media (max-width: 820px) { .cust-sections-grid { grid-template-columns: 1fr; } }

    .cust-info-section {
      background: rgba(20, 16, 13, 0.95);
      border: 1px solid rgba(140, 98, 57, 0.5);
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
    }
    .cust-info-section.guardian-section { border-color: var(--border-brown); background: rgba(28, 21, 16, 0.95); }

    .cust-section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding-bottom: 8px;
      margin-bottom: 10px;
      border-bottom: 1px solid rgba(140, 98, 57, 0.35);
    }
    .cust-section-title {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: var(--text-muted);
    }

    .cust-info-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 10px;
    }
    @media (max-width: 520px) { .cust-info-grid { grid-template-columns: 1fr; } }

    .cust-info-item {
      background: rgba(13, 10, 9, 0.85);
      border: 1px solid rgba(140, 98, 57, 0.25);
      border-radius: 6px;
      padding: 7px 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .cust-info-item.full-span { grid-column: 1 / -1; }
    .cust-info-label { font-size: 0.65rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); }
    .cust-info-value { font-size: 0.84rem; font-weight: 700; color: var(--text-cream); word-break: break-word; line-height: 1.35; }
    .cust-info-value.mono { font-family: monospace; }
    .cust-guardian-empty { font-size: 0.8rem; color: var(--text-muted); padding: 4px 2px; font-style: italic; }

    .cust-history-list { display: flex; flex-direction: column; gap: 7px; }
    .cust-history-item {
      background: rgba(13, 10, 9, 0.85);
      border: 1px solid rgba(140, 98, 57, 0.3);
      border-left: 3px solid var(--border-brown);
      border-radius: 6px;
      padding: 8px 12px;
    }
    .cust-history-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 3px; }
    .cust-history-transition { font-size: 0.8rem; font-weight: 700; color: var(--text-cream); }
    .cust-history-date { font-size: 0.72rem; color: var(--text-muted); font-family: monospace; }
    .cust-history-reason { font-size: 0.76rem; color: var(--text-muted); line-height: 1.4; }
  `;
  document.head.appendChild(style);
})();

function escapeCustomerHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escapeCustomerAttr(str) {
  const AMP = String.fromCharCode(38);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, AMP + 'amp;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/'/g, AMP + '#39;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;');
}

function stripSensitiveCredentials(rec) {
  if (!rec || typeof rec !== 'object') return {};
  const copy = Object.assign({}, rec);
  delete copy.password;
  delete copy.guardianPin;
  delete copy._recordKey;
  return copy;
}

function extractCustomerDob(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const candidates = [
    obj.dob,
    obj.dateOfBirth,
    obj.birthDate,
    obj.birthdate,
    obj.birthday,
    obj.bday
  ];
  for (let i = 0; i < candidates.length; i++) {
    const clean = String(candidates[i] || '').trim();
    if (clean && !/^verified\s*dob$/i.test(clean) && !/^n\/a$/i.test(clean)) {
      return clean;
    }
  }
  return '';
}

function parseCustomerDateMs(rawVal) {
  if (!rawVal) return NaN;
  if (typeof rawVal === 'number') return isNaN(rawVal) ? NaN : rawVal;
  const str = String(rawVal).trim();
  if (!str) return NaN;
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (isoDateOnly) {
    return new Date(
      parseInt(isoDateOnly[1], 10),
      parseInt(isoDateOnly[2], 10) - 1,
      parseInt(isoDateOnly[3], 10)
    ).getTime();
  }
  const parsed = new Date(str).getTime();
  return isNaN(parsed) ? NaN : parsed;
}

function computeAgeYearsFromDOB(dobStr) {
  const ms = parseCustomerDateMs(dobStr);
  if (isNaN(ms)) return null;
  const birth = new Date(ms);
  const today = new Date();
  if (birth > today) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 && age <= 120 ? age : null;
}

function formatBirthdateDisplay(dobStr) {
  const raw = String(dobStr || '').trim();
  if (!raw || /^n\/a$/i.test(raw)) return 'N/A';
  if (/^verified\s*dob$/i.test(raw)) return 'Verified DOB';
  const ms = parseCustomerDateMs(raw);
  if (isNaN(ms)) return raw;
  return formatReadableShortDate(new Date(ms));
}

function extractCustomerIdNumber(rawId) {
  const digits = String(rawId || '').replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function formatExactSignUpDateTime(rawVal) {
  const ms = parseCustomerDateMs(rawVal);
  const targetDate = !isNaN(ms) ? new Date(ms) : new Date();
  return targetDate.toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}

function formatReadableShortDate(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return 'N/A';
  return dateObj.toLocaleDateString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function mergeAccountHistoryLists(existingHist, incomingHist) {
  const combined = [
    ...(Array.isArray(existingHist) ? existingHist : []),
    ...(Array.isArray(incomingHist) ? incomingHist : [])
  ];
  const seen = new Set();
  const unique = [];
  combined.forEach((h) => {
    if (!h || typeof h !== 'object') return;
    const sig = [h.timestamp || '', h.from || '', h.to || '', h.reason || ''].join('|');
    if (seen.has(sig)) return;
    seen.add(sig);
    unique.push(h);
  });
  return unique.sort(
    (a, b) => (parseCustomerDateMs(a.timestamp) || 0) - (parseCustomerDateMs(b.timestamp) || 0)
  );
}

function formatBackendAccountType(c) {
  if (!c) return 'ADULT';
  const choice = String(c.accountChoice || '').toUpperCase().replace(/_/g, ' ');
  const explicitType = String(c.accountType || '').trim();
  const explicitUpper = explicitType.toUpperCase();
  const idType = String(c.idType || '').toLowerCase();
  const ageNum = parseInt(c.age || '18', 10);
  const ageGroup = String(
    c.ageGroup || (!isNaN(ageNum) && ageNum < 18 ? 'MINOR' : 'ADULT')
  ).toUpperCase();

  if (choice === 'MINOR GUARDIAN' || explicitType.toLowerCase().includes('guardian') || idType.includes('guardian')) {
    return "MINOR + Guardian's Credentials";
  }
  if (choice === 'MINOR OWN' || choice === 'MINOR' || ageGroup === 'MINOR' || (!isNaN(ageNum) && ageNum < 18)) {
    return 'MINOR';
  }
  if (choice === 'ADULT' || explicitUpper === 'ADULT') {
    return 'ADULT';
  }
  return 'ADULT';
}

function getCustomerAccountTypeCategory(c) {
  const label = formatBackendAccountType(c).toLowerCase();
  if (label.includes('guardian')) return 'MINOR_GUARDIAN';
  if (label === 'minor' || label.startsWith('minor')) return 'MINOR';
  return 'ADULT';
}

function extractGuardianDetails(c) {
  if (!c) return null;
  const gObj = c.guardian && typeof c.guardian === 'object' ? c.guardian : {};
  let firstName = String(gObj.firstName || c.guardianFirstName || '').trim();
  let lastName = String(gObj.lastName || c.guardianLastName || '').trim();
  let fullName = String(gObj.fullName || c.guardianFullName || '').trim();

  if (!fullName && (firstName || lastName)) fullName = `${firstName} ${lastName}`.trim();
  if ((!firstName || !lastName) && fullName) {
    const parts = fullName.split(/\s+/);
    if (!firstName) firstName = parts[0] || '';
    if (!lastName) lastName = parts.slice(1).join(' ') || '';
  }

  const gender = String(gObj.gender || c.guardianGender || '').trim();
  const dob = String(gObj.dob || c.guardianDob || c.guardianDOB || '').trim();
  const age = String(gObj.age || c.guardianAge || '').trim();
  let idType = String(gObj.idType || c.guardianIdType || '').trim();

  if (!idType && c.idType && String(c.idType).toLowerCase().includes('guardian')) {
    idType = String(c.idType).replace(/^guardian'?s\s+/i, '').trim() || String(c.idType);
  }

  if (!firstName && !lastName && !fullName && !gender && !dob && !age && !idType) return null;

  return {
    firstName: firstName || 'N/A',
    lastName: lastName || 'N/A',
    fullName: fullName || 'N/A',
    gender: gender || 'Not Specified',
    dob: dob || 'N/A',
    age: age ? (age.toLowerCase().includes('year') ? age : `${age} years old`) : 'N/A',
    idType: idType || 'Valid ID'
  };
}

function extractMinorDetails(c) {
  if (!c) return null;
  const mObj = c.minor && typeof c.minor === 'object' ? c.minor : {};
  let firstName = String(mObj.firstName || c.minorFirstName || '').trim();
  let lastName = String(mObj.lastName || c.minorLastName || '').trim();
  let fullName = String(mObj.fullName || c.minorFullName || '').trim();

  if (!fullName && (firstName || lastName)) fullName = `${firstName} ${lastName}`.trim();
  if ((!firstName || !lastName) && fullName) {
    const parts = fullName.split(/\s+/);
    if (!firstName) firstName = parts[0] || '';
    if (!lastName) lastName = parts.slice(1).join(' ') || '';
  }

  const gender = String(mObj.gender || c.minorGender || '').trim();
  const dob = String(mObj.dob || c.minorDob || c.minorDOB || '').trim();
  const liveAge = computeAgeYearsFromDOB(dob);
  const rawAge = liveAge !== null ? String(liveAge) : String(mObj.age || c.minorAge || '').trim();

  if (!firstName && !lastName && !fullName && !gender && !dob && !rawAge) return null;

  return {
    firstName: firstName || 'N/A',
    lastName: lastName || 'N/A',
    fullName: fullName || 'N/A',
    gender: gender || 'Not Specified',
    dob: dob || 'N/A',
    ageNum: liveAge !== null ? liveAge : parseInt(rawAge, 10),
    ageText: rawAge ? (rawAge.toLowerCase().includes('year') ? rawAge : `${rawAge} years old`) : 'N/A'
  };
}

function filterNonEmptyFields(obj) {
  return Object.fromEntries(
    Object.entries(obj || {}).filter(
      ([k, v]) => k !== '_recordKey' && v !== undefined && v !== null && v !== ''
    )
  );
}

function persistPermanentUserRecord(record) {
  if (!record) return;
  try {
    localStorage.removeItem('haraya_wiped_non_catalog_at');
    localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
  } catch (e) {}

  const safeRecord = stripSensitiveCredentials(record);
  const rawDob = extractCustomerDob(safeRecord);
  if (rawDob) {
    safeRecord.dob = rawDob;
    const computedAge = computeAgeYearsFromDOB(rawDob);
    if (computedAge !== null && (!safeRecord.age || /^n\/a$/i.test(String(safeRecord.age)))) {
      safeRecord.age = String(computedAge);
    }
  }

  const realtimeIso = new Date().toISOString();
  const resolvedSignupIso =
    !isNaN(parseCustomerDateMs(safeRecord.signupDate || safeRecord.createdAt))
      ? new Date(parseCustomerDateMs(safeRecord.signupDate || safeRecord.createdAt)).toISOString()
      : realtimeIso;

  safeRecord.signupDate = resolvedSignupIso;
  safeRecord.createdAt = resolvedSignupIso;

  const nonEmptyIncoming = filterNonEmptyFields(safeRecord);

  const normId = String(safeRecord.customerId || safeRecord.userId || '').trim().toUpperCase();
  const normUser = String(safeRecord.username || '')
    .replace(/^@+/, '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();

  const matchesRec = (u) => {
    if (!u) return false;
    const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
    const uUser = String(u.username || '')
      .replace(/^@+/, '')
      .replace(/_/g, ' ')
      .trim()
      .toLowerCase();
    return Boolean((normId && uId === normId) || (normUser && uUser === normUser));
  };

  const mergeIntoExisting = (u) => {
    const cleanExisting = stripSensitiveCredentials(u);
    const mergedDob = extractCustomerDob(safeRecord) || extractCustomerDob(cleanExisting);
    const mergedAge =
      (mergedDob && computeAgeYearsFromDOB(mergedDob) !== null
        ? String(computeAgeYearsFromDOB(mergedDob))
        : '') ||
      (safeRecord.age && !/^n\/a$/i.test(String(safeRecord.age)) ? String(safeRecord.age) : '') ||
      (cleanExisting.age && !/^n\/a$/i.test(String(cleanExisting.age)) ? String(cleanExisting.age) : '');

    return stripSensitiveCredentials({
      ...cleanExisting,
      ...nonEmptyIncoming,
      dob: mergedDob,
      age: mergedAge,
      accountHistory: mergeAccountHistoryLists(cleanExisting.accountHistory, safeRecord.accountHistory)
    });
  };

  ['haraya_registered_users', 'haraya_user_profiles'].forEach((storageKey) => {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(list)) return;
      let found = false;
      const next = list.map((u) => {
        if (!matchesRec(u)) return stripSensitiveCredentials(u);
        found = true;
        return mergeIntoExisting(u);
      });
      if (!found && (normId || normUser)) {
        next.push(safeRecord);
      }
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch (e) {}
  });

  if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
    try {
      const store = getRegisteredUsers();
      if (Array.isArray(store)) {
        let found = false;
        const nextStore = store.map((u) => {
          if (!matchesRec(u)) return stripSensitiveCredentials(u);
          found = true;
          return mergeIntoExisting(u);
        });
        if (!found && (normId || normUser)) {
          nextStore.push(safeRecord);
        }
        saveRegisteredUsers(nextStore);
      }
    } catch (e) {}
  }

  const apiBase = window.HARAYA_API_BASE || '';
  try {
    fetch(`${apiBase}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nonEmptyIncoming)
    }).catch(() => {});
  } catch (e) {}
}

window.saveSignUpToCustomerBackend = function (signUpPayload) {
  if (!signUpPayload || typeof signUpPayload !== 'object') return null;
  const nowIso = new Date().toISOString();
  const cleanUser = String(signUpPayload.username || '').replace(/^@+/, '').trim();
  const fn = String(signUpPayload.firstName || '').trim();
  const ln = String(signUpPayload.lastName || '').trim();
  const fullName = String(signUpPayload.fullName || `${fn} ${ln}`.trim() || cleanUser).trim();
  const dob = extractCustomerDob(signUpPayload);
  const computedAge = computeAgeYearsFromDOB(dob);
  const ageVal =
    computedAge !== null
      ? String(computedAge)
      : String(signUpPayload.age ?? '').trim();

  const record = stripSensitiveCredentials({
    ...signUpPayload,
    customerId: String(signUpPayload.customerId || signUpPayload.userId || '').trim(),
    username: cleanUser,
    firstName: fn,
    lastName: ln,
    fullName: fullName,
    customerName: fullName,
    dob: dob,
    age: ageVal,
    signupDate: nowIso,
    createdAt: nowIso,
    isActivated: true,
    accountStatus: 'ACTIVATED'
  });

  persistPermanentUserRecord(record);
  return record;
};

function persistAutoUpgradedAdultRecord(upgradedRec) {
  persistPermanentUserRecord({
    ...upgradedRec,
    accountChoice: 'ADULT',
    accountType: 'ADULT',
    ageGroup: 'ADULT',
    matureRestricted: false
  });
}

function readStoredAnnualActivationState(username) {
  const rawUser = String(username || '').trim();
  const cleanUser = rawUser.replace(/^@+/, '').toLowerCase();
  const candidates = [
    rawUser ? `haraya_annual_activation_${rawUser.toLowerCase()}` : '',
    cleanUser ? `haraya_annual_activation_${cleanUser}` : '',
    cleanUser ? `haraya_annual_activation_@${cleanUser}` : ''
  ].filter(Boolean);

  for (let i = 0; i < candidates.length; i++) {
    try {
      const raw = localStorage.getItem(candidates[i]);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.lastActivatedYear === 'number') return parsed;
      }
    } catch (e) {}
  }
  return null;
}

function isRecordMarkedInactive(u) {
  if (!u) return false;
  const st = String(u.accountStatus || '').trim().toUpperCase();
  return (
    u.isActivated === false ||
    st === 'DEACTIVATED' ||
    st === 'INACTIVE' ||
    st === 'NOT_ACTIVATED' ||
    st === 'NOT ACTIVATED'
  );
}

window.resolveCustomerActivationStatus = function (c) {
  const DAY_MS = 86400000;
  const explicitlyInactive = isRecordMarkedInactive(c);
  const signupMs = parseCustomerDateMs(c && (c.signupDate || c.createdAt));
  const signupDate = !isNaN(signupMs) ? new Date(signupMs) : null;
  const storedState = !explicitlyInactive ? readStoredAnnualActivationState(c && c.username) : null;

  let lastActivatedYear = signupDate ? signupDate.getFullYear() : new Date().getFullYear();
  if (c && typeof c.lastActivatedYear === 'number' && !isNaN(c.lastActivatedYear)) {
    lastActivatedYear = Math.max(lastActivatedYear, c.lastActivatedYear);
  }
  if (storedState && typeof storedState.lastActivatedYear === 'number') {
    lastActivatedYear = Math.max(lastActivatedYear, storedState.lastActivatedYear);
  }

  let nextAnniversaryDate = null;
  let diffDays = null;
  let expiredPastGrace = false;
  let inGracePeriod = false;

  if (signupDate) {
    nextAnniversaryDate = new Date(
      lastActivatedYear + 1,
      signupDate.getMonth(),
      signupDate.getDate(),
      23,
      59,
      59
    );
    diffDays = Math.ceil((nextAnniversaryDate.getTime() - Date.now()) / DAY_MS);
    expiredPastGrace = diffDays < -3;
    inGracePeriod = diffDays < 0 && diffDays >= -3;
  }

  const deactivatedAtRaw = (c && (c.deactivatedAt || c.deletedAt)) || '';
  const deactivatedAtReadable = deactivatedAtRaw ? formatExactSignUpDateTime(deactivatedAtRaw) : '';

  if (explicitlyInactive || expiredPastGrace) {
    return {
      isActive: false,
      code: 'INACTIVE',
      label: 'Not Activated',
      subText: 'Did not reactivate',
      detailText: deactivatedAtReadable
        ? `Deleted on customer end: ${deactivatedAtReadable}`
        : nextAnniversaryDate
          ? `Missed renewal (${formatReadableShortDate(nextAnniversaryDate)})`
          : 'Failed annual reactivation'
    };
  }

  return {
    isActive: true,
    code: 'ACTIVE',
    label: 'Activated',
    subText: inGracePeriod ? 'In 3-day grace period' : '',
    detailText: nextAnniversaryDate
      ? `Next renewal: ${formatReadableShortDate(nextAnniversaryDate)}`
      : 'Active account'
  };
};

window.getAllRegisteredCustomers = function () {
  const wipedAt = Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0);
  const permanentOnly =
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1';
  if (permanentOnly || wipedAt > 0) {
    return [];
  }

  const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
  let localReg = [];
  let localProf = [];
  let archivedDeactivated = [];

  try {
    localReg = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
    if (!Array.isArray(localReg)) localReg = [];
  } catch (e) { localReg = []; }

  try {
    localProf = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
    if (!Array.isArray(localProf)) localProf = [];
  } catch (e) { localProf = []; }

  try {
    archivedDeactivated = JSON.parse(localStorage.getItem('haraya_deleted_accounts') || '[]');
    if (!Array.isArray(archivedDeactivated)) archivedDeactivated = [];
  } catch (e) { archivedDeactivated = []; }

  const mergedMap = new Map();

  function isRealCustomerId(idVal) {
    const clean = String(idVal || '').trim().toUpperCase();
    return Boolean(clean && clean !== 'CUST-001' && clean !== 'N/A');
  }

  function upsertCustomerRecord(u, options = {}) {
    if (!u) return;
    const cleanU = stripSensitiveCredentials(u);
    const fromActivity = Boolean(options.fromActivity);
    const fromDeactivatedArchive = Boolean(options.fromDeactivatedArchive);
    const archiveIndex = options.archiveIndex || 0;

    const rawUser = String(cleanU.username || '').trim();
    const rawCustId = String(cleanU.customerId || cleanU.userId || '').trim();
    if (!rawUser && !rawCustId) return;
    if (rawUser.startsWith('@dev') || String(cleanU.role || '').toLowerCase() === 'developer') return;

    const normUser = rawUser.replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
    const normId = rawCustId.toUpperCase();
    const incomingHasRealId = isRealCustomerId(normId);
    const incomingIsInactive = fromDeactivatedArchive || isRecordMarkedInactive(cleanU);

    let matchKey = incomingHasRealId
      ? `ID:${normId}`
      : fromDeactivatedArchive
        ? `ARCHIVED:${normUser || 'USER'}:${cleanU.deletedAt || cleanU.deactivatedAt || archiveIndex}`
        : normUser || normId;

    for (const [k, v] of mergedMap.entries()) {
      const existingNormUser = String(v.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      const existingNormId = String(v.customerId || v.userId || '').trim().toUpperCase();
      const existingHasRealId = isRealCustomerId(existingNormId);
      const existingIsInactive = isRecordMarkedInactive(v);

      if (incomingHasRealId && existingHasRealId && normId === existingNormId) {
        matchKey = k;
        break;
      }
      if (incomingHasRealId && existingHasRealId && normId !== existingNormId) continue;
      if (fromDeactivatedArchive && !existingIsInactive) continue;
      if (!fromActivity && !incomingIsInactive && existingIsInactive) continue;
      if (!incomingHasRealId && !existingHasRealId && normUser && existingNormUser === normUser) {
        matchKey = k;
        break;
      }
    }

    // Never let old orders / tx_history records overwrite an already-registered customer
    if (fromActivity && mergedMap.has(matchKey)) {
      return;
    }

    const existing = stripSensitiveCredentials(mergedMap.get(matchKey) || {});
    const existingRawDate = existing.signupDate || existing.createdAt;
    const incomingRawDate = cleanU.signupDate || cleanU.createdAt;
    const existingMs = parseCustomerDateMs(existingRawDate);
    const incomingMs = parseCustomerDateMs(incomingRawDate);
    const incomingIsOlder =
      !isNaN(existingMs) && !isNaN(incomingMs) && incomingMs < existingMs;

    const primary = incomingIsOlder ? existing : cleanU;
    const secondary = incomingIsOlder ? cleanU : existing;

    let fn = primary.firstName || secondary.firstName || '';
    let ln = primary.lastName || secondary.lastName || '';
    const full = primary.fullName || primary.customerName || secondary.fullName || secondary.customerName || '';

    if (!fn && !ln && full && full !== 'Verified Customer' && full !== 'Customer') {
      const parts = String(full).trim().split(/\s+/);
      fn = parts[0] || '';
      ln = parts.slice(1).join(' ') || '';
    }

    let resolvedIso = !isNaN(existingMs) ? new Date(existingMs).toISOString() : new Date().toISOString();
    if (!isNaN(incomingMs) && !incomingIsOlder) {
      if (isNaN(existingMs) || !fromActivity) {
        resolvedIso = new Date(incomingMs).toISOString();
      }
    }

    const primaryDob = extractCustomerDob(primary);
    const secondaryDob = extractCustomerDob(secondary);
    const resolvedDob = primaryDob || secondaryDob || '';

    const primaryAge = String(primary.age ?? '').trim();
    const secondaryAge = String(secondary.age ?? '').trim();
    const computedAge = computeAgeYearsFromDOB(resolvedDob);
    const resolvedAge =
      (computedAge !== null ? String(computedAge) : '') ||
      (primaryAge && !/^n\/a$/i.test(primaryAge) ? primaryAge : '') ||
      (secondaryAge && !/^n\/a$/i.test(secondaryAge) ? secondaryAge : '') ||
      '';

    const cleanPrimary = filterNonEmptyFields(primary);
    const cleanSecondary = filterNonEmptyFields(secondary);
    const mergedGuardian =
      existing.guardian || cleanU.guardian
        ? stripSensitiveCredentials(
            Object.assign(
              {},
              filterNonEmptyFields(secondary.guardian || {}),
              filterNonEmptyFields(primary.guardian || {})
            )
          )
        : undefined;
    const mergedMinor =
      existing.minor || cleanU.minor
        ? stripSensitiveCredentials(
            Object.assign(
              {},
              filterNonEmptyFields(secondary.minor || {}),
              filterNonEmptyFields(primary.minor || {})
            )
          )
        : undefined;
    const mergedHistory = mergeAccountHistoryLists(existing.accountHistory, cleanU.accountHistory);

    const primaryUsername = String(primary.username || '').replace(/^@+/, '').trim();
    const secondaryUsername = String(secondary.username || '').replace(/^@+/, '').trim();
    const resolvedUsername = primaryUsername || secondaryUsername || rawCustId;

    const combinedName = `${fn} ${ln}`.trim() || full || resolvedUsername;
    const finalInactive = incomingIsOlder
      ? isRecordMarkedInactive(existing)
      : isRecordMarkedInactive(existing) || incomingIsInactive;

    const mergedRecord = Object.assign(
      {},
      cleanSecondary,
      cleanPrimary,
      {
        _recordKey: matchKey,
        customerId: (incomingHasRealId ? rawCustId : '') || existing.customerId || existing.userId || rawCustId || 'CUST-001',
        username: resolvedUsername,
        firstName: fn,
        lastName: ln,
        fullName: combinedName,
        customerName: combinedName,
        dob: resolvedDob,
        age: resolvedAge,
        signupDate: resolvedIso,
        createdAt: resolvedIso,
        isActivated: finalInactive ? false : true,
        accountStatus: finalInactive ? 'NOT_ACTIVATED' : 'ACTIVATED',
        deactivatedAt: finalInactive
          ? (cleanU.deactivatedAt || cleanU.deletedAt || existing.deactivatedAt || existing.deletedAt || '')
          : '',
        accountHistory: mergedHistory
      }
    );

    delete mergedRecord.password;
    delete mergedRecord.guardianPin;

    if (mergedGuardian) mergedRecord.guardian = mergedGuardian;
    if (mergedMinor) mergedRecord.minor = mergedMinor;
    mergedMap.set(matchKey, mergedRecord);
  }

  // Load backup profiles first, then localStorage registered users, then server database (most authoritative)
  localProf.forEach((u) => upsertCustomerRecord(u, { fromActivity: false }));
  localReg.forEach((u) => upsertCustomerRecord(u, { fromActivity: false }));
  if (Array.isArray(storeUsers)) storeUsers.forEach((u) => upsertCustomerRecord(u, { fromActivity: false }));

  archivedDeactivated.forEach((d, idx) => {
    upsertCustomerRecord(
      Object.assign({}, d, {
        accountStatus: 'NOT_ACTIVATED',
        isActivated: false,
        deactivatedAt: d.deactivatedAt || d.deletedAt || ''
      }),
      { fromActivity: false, fromDeactivatedArchive: true, archiveIndex: idx }
    );
  });

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('haraya_tx_history_')) continue;
      const fallbackUname = k.replace('haraya_tx_history_', '');
      const txList = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(txList)) {
        txList.forEach((tx) => {
          if (!tx) return;
          const txMs = parseCustomerDateMs(tx.startAt || tx.createdAt || tx.startDateISO);
          upsertCustomerRecord(
            {
              customerId: tx.customerId,
              username: tx.username || fallbackUname,
              customerName: tx.customerName,
              createdAt: !isNaN(txMs) ? new Date(txMs).toISOString() : undefined
            },
            { fromActivity: true }
          );
        });
      }
    }
  } catch (e) {}

  const globalOrders = typeof getOrders === 'function' ? getOrders() : [];
  let lsOrders = [];
  try {
    lsOrders = JSON.parse(
      localStorage.getItem('haraya_orders_data') || localStorage.getItem('haraya_orders') || '[]'
    );
    if (!Array.isArray(lsOrders)) lsOrders = [];
  } catch (e) { lsOrders = []; }

  [...globalOrders, ...lsOrders].forEach((o) => {
    if (!o || (!o.customerId && !o.username && !o.customerName)) return;
    const orderMs = parseCustomerDateMs(o.startAt || o.date || o.startDateISO);
    upsertCustomerRecord(
      {
        customerId: o.customerId,
        username: o.username || o.customerId,
        customerName: o.customerName,
        createdAt: !isNaN(orderMs) ? new Date(orderMs).toISOString() : undefined
      },
      { fromActivity: true }
    );
  });

  const finalList = Array.from(mergedMap.values()).map((rec) => {
    const currentLabel = formatBackendAccountType(rec);
    if (currentLabel === "MINOR + Guardian's Credentials") {
      const minorDob = (rec.minor && rec.minor.dob) || rec.minorDob || '';
      const minorAge = computeAgeYearsFromDOB(minorDob);
      if (minorAge !== null && minorAge >= 18) {
        const nowIso = new Date().toISOString();
        const history = mergeAccountHistoryLists(rec.accountHistory, [
          {
            from: "MINOR + Guardian's Credentials",
            to: 'ADULT',
            reason: `Minor turned 18 (DOB: ${minorDob}) — automatic upgrade`,
            timestamp: nowIso
          }
        ]);
        const upgraded = {
          ...rec,
          accountChoice: 'ADULT',
          accountType: 'ADULT',
          ageGroup: 'ADULT',
          matureRestricted: false,
          minor: rec.minor ? { ...rec.minor, age: String(minorAge) } : undefined,
          accountHistory: history
        };
        persistAutoUpgradedAdultRecord(upgraded);
        return upgraded;
      }
    }
    return rec;
  });

  return finalList.sort((a, b) => {
    const aMs = parseCustomerDateMs(a.signupDate || a.createdAt);
    const bMs = parseCustomerDateMs(b.signupDate || b.createdAt);
    const safeA = isNaN(aMs) ? 0 : aMs;
    const safeB = isNaN(bMs) ? 0 : bMs;
    if (safeB !== safeA) return safeB - safeA;
    return extractCustomerIdNumber(b.customerId || b.userId) - extractCustomerIdNumber(a.customerId || a.userId);
  });
};

window.setBackendCustomerStatusFilter = function (statusVal) {
  customerStatusFilter = statusVal || 'ALL';
  window.renderCustomersSection();
};

window.setBackendCustomerAccountTypeFilter = function (typeVal) {
  customerAccountTypeFilter = typeVal || 'ALL';
  window.renderCustomersSection();
};

window.resetBackendCustomerFilters = function () {
  customerSearchQuery = '';
  customerStatusFilter = 'ALL';
  customerAccountTypeFilter = 'ALL';
  window.renderCustomersSection();
};

window.renderCustomersSection = function () {
  const view = document.getElementById('dev-main-view');
  if (!view) return;

  const customers = window.getAllRegisteredCustomers();
  const enriched = customers.map((c) => ({
    customer: c,
    activation: window.resolveCustomerActivationStatus(c),
    accountTypeCategory: getCustomerAccountTypeCategory(c)
  }));

  const totalCount = enriched.length;
  const activeCount = enriched.filter((item) => item.activation.isActive).length;
  const inactiveCount = totalCount - activeCount;

  const q = customerSearchQuery.trim().toLowerCase();
  const filtered = enriched.filter(({ customer: c, activation, accountTypeCategory }) => {
    if (customerStatusFilter === 'ACTIVE' && !activation.isActive) return false;
    if (customerStatusFilter === 'INACTIVE' && activation.isActive) return false;
    if (customerAccountTypeFilter !== 'ALL' && accountTypeCategory !== customerAccountTypeFilter) return false;
    if (!q) return true;
    const cid = String(c.customerId || c.userId || '').toLowerCase();
    const fullName = `${c.firstName || ''} ${c.lastName || ''} ${c.customerName || ''}`.toLowerCase();
    const uname = String(c.username || '').toLowerCase();
    const acctType = formatBackendAccountType(c).toLowerCase();
    const idType = String(c.idType || '').toLowerCase();
    const statusText = activation.label.toLowerCase();
    const guardianInfo = extractGuardianDetails(c);
    const guardianName = guardianInfo ? guardianInfo.fullName.toLowerCase() : '';
    const minorInfo = extractMinorDetails(c);
    const minorName = minorInfo ? minorInfo.fullName.toLowerCase() : '';
    return (
      cid.includes(q) ||
      fullName.includes(q) ||
      uname.includes(q) ||
      acctType.includes(q) ||
      idType.includes(q) ||
      statusText.includes(q) ||
      guardianName.includes(q) ||
      minorName.includes(q)
    );
  });

  const hasActiveFilters = Boolean(
    q || customerStatusFilter !== 'ALL' || customerAccountTypeFilter !== 'ALL'
  );

  view.innerHTML = `
    <div class="dev-panel">
      <div class="dev-search-box">
        <input type="text" id="dev-customer-search" class="dev-search-input"
               placeholder="Search by Customer ID, Full Name, Guardian/Minor Name, Username, Account Type, or Status..."
               value="${escapeCustomerAttr(customerSearchQuery)}">
        <span class="dev-search-icon">${window.SEARCH_SVG_ICON || ''}</span>
      </div>
      <div class="dev-toolbar">
        <div class="cust-toolbar-title-group">
          <div class="dev-panel-title">Registered Customers Database</div>
          <span class="cust-summary-pill active">Activated: ${activeCount}</span>
          <span class="cust-summary-pill inactive">Not Activated: ${inactiveCount}</span>
        </div>
        <div class="dev-toolbar-actions">
          <select id="dev-customer-type-filter" class="dev-select"
                  onchange="setBackendCustomerAccountTypeFilter(this.value)" title="Filter by Account Type">
            <option value="ALL" ${customerAccountTypeFilter === 'ALL' ? 'selected' : ''}>All Account Types</option>
            <option value="ADULT" ${customerAccountTypeFilter === 'ADULT' ? 'selected' : ''}>Adult</option>
            <option value="MINOR" ${customerAccountTypeFilter === 'MINOR' ? 'selected' : ''}>Minor</option>
            <option value="MINOR_GUARDIAN" ${customerAccountTypeFilter === 'MINOR_GUARDIAN' ? 'selected' : ''}>Minor + Guardian</option>
          </select>
          <select id="dev-customer-status-filter" class="dev-select"
                  onchange="setBackendCustomerStatusFilter(this.value)" title="Filter by Account Activation Status">
            <option value="ALL" ${customerStatusFilter === 'ALL' ? 'selected' : ''}>All Accounts (${totalCount})</option>
            <option value="ACTIVE" ${customerStatusFilter === 'ACTIVE' ? 'selected' : ''}>Activated (${activeCount})</option>
            <option value="INACTIVE" ${customerStatusFilter === 'INACTIVE' ? 'selected' : ''}>Not Activated (${inactiveCount})</option>
          </select>
          ${hasActiveFilters ? `<button type="button" class="dev-btn" onclick="resetBackendCustomerFilters()" style="border-color: rgba(217, 130, 43, 0.7); color: #f3b169;">Reset</button>` : ''}
        </div>
      </div>
      <div class="dev-table-wrap">
        <table class="dev-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Full Name & Username</th>
              <th>Date of Birth & Age</th>
              <th class="cust-fixed-col-end">Sign-Up Date</th>
              <th class="cust-mutable-col-start cust-mutable-col">Account Type</th>
              <th class="cust-mutable-col">Account Status</th>
              <th class="cust-mutable-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--text-muted);">No customers matched your active filter.${hasActiveFilters ? '<button type="button" class="tbl-btn" style="margin-left:10px;" onclick="resetBackendCustomerFilters()">Reset Filters</button>' : ''}</td></tr>`
                : filtered
                    .map(({ customer: c, activation }, i) => {
                      const custId = String(c.customerId || c.userId || `CUST-${String(i + 1).padStart(3, '0')}`);
                      const guardian = extractGuardianDetails(c);
                      const accountTypeLabel = formatBackendAccountType(c);
                      const isGuardianAcct = accountTypeLabel.toLowerCase().includes('guardian');
                      const primaryName =
                        (isGuardianAcct && guardian && guardian.fullName !== 'N/A' ? guardian.fullName : '') ||
                        `${c.firstName || ''} ${c.lastName || ''}`.trim() ||
                        c.customerName ||
                        c.username ||
                        'N/A';
                      const unameStr = String(c.username || custId).replace(/^@+/, '');
                      const lookupKey = c._recordKey || (custId !== 'CUST-001' ? custId : unameStr);
                      const safeKey = escapeCustomerAttr(
                        String(lookupKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
                      );
                      const rawHolderDob =
                        (isGuardianAcct && guardian && guardian.dob && guardian.dob !== 'N/A'
                          ? guardian.dob
                          : extractCustomerDob(c));
                      const displayDob = formatBirthdateDisplay(rawHolderDob);
                      const computedHolderAge = computeAgeYearsFromDOB(rawHolderDob);
                      const rawHolderAge =
                        computedHolderAge !== null
                          ? `${computedHolderAge} years old`
                          : isGuardianAcct && guardian && guardian.age && guardian.age !== 'N/A'
                            ? guardian.age
                            : c.age
                              ? `${c.age} years old`
                              : 'N/A';
                      const displayAgeText = rawHolderAge;
                      const signupReadable = formatExactSignUpDateTime(c.signupDate || c.createdAt);
                      const statusClass = activation.isActive ? 'active' : 'inactive';

                      return `
                        <tr class="${activation.isActive ? '' : 'cust-row-inactive'}">
                          <td><span class="id-code-pill">${escapeCustomerHTML(custId)}</span></td>
                          <td>
                            <div style="font-weight:700; color:var(--text-cream);">${escapeCustomerHTML(primaryName)}</div>
                            <div style="font-family:monospace; font-size:0.76rem; color:var(--text-muted); margin-top:2px;">@${escapeCustomerHTML(unameStr)}</div>
                          </td>
                          <td>
                            <div>${escapeCustomerHTML(displayDob)}</div>
                            <div style="font-size:0.76rem; color:var(--text-muted); margin-top:2px;">${escapeCustomerHTML(displayAgeText)}</div>
                          </td>
                          <td class="cust-fixed-col-end" style="white-space:nowrap;">${escapeCustomerHTML(signupReadable)}</td>
                          <td class="cust-mutable-col-start cust-mutable-col"><span class="status-badge neutral">${escapeCustomerHTML(accountTypeLabel)}</span></td>
                          <td class="cust-mutable-col">
                            <span class="cust-status-pill ${statusClass}" title="${escapeCustomerAttr(activation.detailText)}">
                              <span class="cust-status-dot"></span>
                              ${escapeCustomerHTML(activation.label)}
                            </span>
                            ${activation.subText ? `<div class="cust-status-sub">${escapeCustomerHTML(activation.subText)}</div>` : ''}
                          </td>
                          <td class="cust-mutable-col">
                            <div class="table-action-group">
                              <button type="button" class="tbl-btn" onclick="viewCustomerFullModal('${safeKey}')">View</button>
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

  const inp = document.getElementById('dev-customer-search');
  if (inp) {
    inp.addEventListener('input', (e) => {
      customerSearchQuery = e.target.value;
      window.renderCustomersSection();
      const el = document.getElementById('dev-customer-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }
};

window.viewCustomerFullModal = function (identifier) {
  const rawKey = String(identifier || '');
  const norm = rawKey.replace(/^@+/, '').toLowerCase();
  const c = window.getAllRegisteredCustomers().find((u) => {
    return (
      (u._recordKey && u._recordKey === rawKey) ||
      String(u.customerId || u.userId || '').toLowerCase() === norm ||
      String(u.username || '').replace(/^@+/, '').toLowerCase() === norm
    );
  });
  if (!c || typeof openDevModal !== 'function') return;

  const activation = window.resolveCustomerActivationStatus(c);
  const custId = c.customerId || c.userId || 'N/A';
  const accountTypeLabel = formatBackendAccountType(c);
  const isGuardianAccount = accountTypeLabel.toLowerCase().includes('guardian');
  const guardian = extractGuardianDetails(c);
  const minor = extractMinorDetails(c);

  const primaryFullName =
    (isGuardianAccount && guardian && guardian.fullName !== 'N/A' ? guardian.fullName : '') ||
    `${c.firstName || ''} ${c.lastName || ''}`.trim() ||
    c.customerName ||
    'N/A';
  const firstName =
    (isGuardianAccount && guardian && guardian.firstName !== 'N/A' ? guardian.firstName : c.firstName) ||
    primaryFullName.split(/\s+/)[0] ||
    'N/A';
  const lastName =
    (isGuardianAccount && guardian && guardian.lastName !== 'N/A' ? guardian.lastName : c.lastName) ||
    primaryFullName.split(/\s+/).slice(1).join(' ') ||
    'N/A';
  const unameStr = String(c.username || 'N/A').replace(/^@+/, '');
  const signupReadable = formatExactSignUpDateTime(c.signupDate || c.createdAt);
  const ageNum = parseInt(c.age || '18', 10);
  const isMinorAccount =
    accountTypeLabel.toUpperCase().startsWith('MINOR') ||
    (!isGuardianAccount && !isNaN(ageNum) && ageNum < 18);

  const personalSectionTitle = isGuardianAccount
    ? "Account Holder / Guardian's Personal Information (ID Owner)"
    : 'Customer Personal Information';

  const holderDobRaw =
    (isGuardianAccount && guardian && guardian.dob !== 'N/A'
      ? guardian.dob
      : extractCustomerDob(c)) || 'N/A';
  const holderDob = formatBirthdateDisplay(holderDobRaw);
  const computedAgeFromHolderDob = computeAgeYearsFromDOB(holderDobRaw);
  const holderAge =
    computedAgeFromHolderDob !== null
      ? `${computedAgeFromHolderDob} years old`
      : isGuardianAccount && guardian && guardian.age !== 'N/A'
        ? guardian.age
        : c.age
          ? `${c.age} years old`
          : 'N/A';
  const holderGender =
    (isGuardianAccount && guardian && guardian.gender !== 'Not Specified' ? guardian.gender : c.gender) ||
    'Not Specified';

  const avatarHTML = c.photo
    ? `<img src="${escapeCustomerAttr(c.photo)}" alt="${escapeCustomerAttr(primaryFullName)}" onerror="this.style.display='none'">`
    : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;

  const minorSectionHTML = minor
    ? `
      <div class="cust-info-section">
        <div class="cust-section-header">
          <span class="cust-section-title">Minor's Information</span>
          <span class="status-badge ${minor.ageNum >= 18 ? 'ok' : 'neutral'}">
            ${minor.ageNum >= 18 ? 'Reached 18 (Upgraded)' : 'Under 18'}
          </span>
        </div>
        <div class="cust-info-grid">
          <div class="cust-info-item"><span class="cust-info-label">Minor First Name</span><span class="cust-info-value">${escapeCustomerHTML(minor.firstName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Minor Last Name</span><span class="cust-info-value">${escapeCustomerHTML(minor.lastName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Minor Full Name</span><span class="cust-info-value">${escapeCustomerHTML(minor.fullName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Minor Gender</span><span class="cust-info-value">${escapeCustomerHTML(minor.gender)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Minor Date of Birth</span><span class="cust-info-value">${escapeCustomerHTML(minor.dob)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Minor Age</span><span class="cust-info-value">${escapeCustomerHTML(minor.ageText)}</span></div>
        </div>
      </div>
    `
    : '';

  const guardianSectionHTML =
    isGuardianAccount || guardian
      ? `
        <div class="cust-info-section guardian-section">
          <div class="cust-section-header">
            <span class="cust-section-title">Guardian's Information</span>
            <span class="status-badge ok">Verified 18+ Guardian</span>
          </div>
          ${
            guardian
              ? `
                <div class="cust-info-grid">
                  <div class="cust-info-item"><span class="cust-info-label">Guardian First Name</span><span class="cust-info-value">${escapeCustomerHTML(guardian.firstName)}</span></div>
                  <div class="cust-info-item"><span class="cust-info-label">Guardian Last Name</span><span class="cust-info-value">${escapeCustomerHTML(guardian.lastName)}</span></div>
                  <div class="cust-info-item"><span class="cust-info-label">Guardian Full Name</span><span class="cust-info-value">${escapeCustomerHTML(guardian.fullName)}</span></div>
                  <div class="cust-info-item"><span class="cust-info-label">Guardian Gender</span><span class="cust-info-value">${escapeCustomerHTML(guardian.gender)}</span></div>
                  <div class="cust-info-item"><span class="cust-info-label">Guardian Date of Birth</span><span class="cust-info-value">${escapeCustomerHTML(guardian.dob)}</span></div>
                  <div class="cust-info-item"><span class="cust-info-label">Guardian Age</span><span class="cust-info-value">${escapeCustomerHTML(guardian.age)}</span></div>
                  <div class="cust-info-item full-span"><span class="cust-info-label">Guardian Valid ID Type</span><span class="cust-info-value">${escapeCustomerHTML(guardian.idType)}</span></div>
                </div>
              `
              : `<div class="cust-guardian-empty">No separate guardian personal details were recorded for this account.</div>`
          }
        </div>
      `
      : '';

  const extraSectionsHTML =
    minorSectionHTML && guardianSectionHTML
      ? `<div class="cust-sections-grid">${minorSectionHTML}${guardianSectionHTML}</div>`
      : `${minorSectionHTML}${guardianSectionHTML}`;

  const historyList = Array.isArray(c.accountHistory) ? c.accountHistory : [];
  const historySectionHTML = `
    <div class="cust-info-section">
      <div class="cust-section-header">
        <span class="cust-section-title">Account Type Change History</span>
        <span class="status-badge neutral">${historyList.length} Record${historyList.length === 1 ? '' : 's'}</span>
      </div>
      ${
        historyList.length === 0
          ? `<div class="cust-guardian-empty">No account type changes recorded yet.</div>`
          : `
            <div class="cust-history-list">
              ${historyList
                .slice()
                .reverse()
                .map(
                  (h) => `
                    <div class="cust-history-item">
                      <div class="cust-history-top">
                        <span class="cust-history-transition">${escapeCustomerHTML(h.from || 'Initial')} → ${escapeCustomerHTML(h.to || 'Updated')}</span>
                        <span class="cust-history-date">${escapeCustomerHTML(formatExactSignUpDateTime(h.timestamp))}</span>
                      </div>
                      <div class="cust-history-reason">${escapeCustomerHTML(h.reason || '')}</div>
                    </div>
                  `
                )
                .join('')}
            </div>
          `
      }
    </div>
  `;

  openDevModal(`
    <div class="dev-modal-header" style="margin-bottom: 14px; padding-bottom: 10px;">
      <div class="dev-modal-title">Customer Sign-Up Credentials & Profile</div>
      <button type="button" class="close-nav-btn" onclick="closeDevModal()" title="Close">×</button>
    </div>

    <div class="cust-modal-hero">
      <div class="cust-hero-left">
        <div class="cust-hero-avatar">${avatarHTML}</div>
        <div class="cust-hero-identity">
          <div class="cust-hero-name">${escapeCustomerHTML(primaryFullName)}</div>
          <div class="cust-hero-sub">
            <span class="id-code-pill">${escapeCustomerHTML(custId)}</span>
            <span>@${escapeCustomerHTML(unameStr)}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="cust-sections-grid">
      <div class="cust-info-section">
        <div class="cust-section-header">
          <span class="cust-section-title">Account Credentials & Registration</span>
        </div>
        <div class="cust-info-grid">
          <div class="cust-info-item"><span class="cust-info-label">Customer ID</span><span class="cust-info-value mono">${escapeCustomerHTML(custId)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Account Status</span><span class="cust-info-value" style="color:${activation.isActive ? '#7ee276' : '#ff9c99'};">${escapeCustomerHTML(activation.label)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Account Type</span><span class="cust-info-value">${escapeCustomerHTML(accountTypeLabel)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Activation Details</span><span class="cust-info-value">${escapeCustomerHTML(activation.detailText)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Username</span><span class="cust-info-value mono">@${escapeCustomerHTML(unameStr)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Type of ID</span><span class="cust-info-value">${escapeCustomerHTML(c.idType || 'Valid ID')}</span></div>
          <div class="cust-info-item full-span"><span class="cust-info-label">Sign-Up Date & Time</span><span class="cust-info-value">${escapeCustomerHTML(signupReadable)}</span></div>
        </div>
      </div>

      <div class="cust-info-section">
        <div class="cust-section-header">
          <span class="cust-section-title">${personalSectionTitle}</span>
          ${isGuardianAccount || !isMinorAccount ? '<span class="status-badge ok">18+ Adult</span>' : '<span class="status-badge neutral">Under 18</span>'}
        </div>
        <div class="cust-info-grid">
          <div class="cust-info-item"><span class="cust-info-label">First Name</span><span class="cust-info-value">${escapeCustomerHTML(firstName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Last Name</span><span class="cust-info-value">${escapeCustomerHTML(lastName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Full Name</span><span class="cust-info-value">${escapeCustomerHTML(primaryFullName)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Gender</span><span class="cust-info-value">${escapeCustomerHTML(holderGender)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Date of Birth</span><span class="cust-info-value">${escapeCustomerHTML(holderDob)}</span></div>
          <div class="cust-info-item"><span class="cust-info-label">Age</span><span class="cust-info-value">${escapeCustomerHTML(holderAge)}</span></div>
        </div>
      </div>
    </div>

    ${extraSectionsHTML}
    ${historySectionHTML}

    <div style="margin-top: 10px; text-align: right;">
      <button type="button" class="dev-btn primary" onclick="closeDevModal()">Close</button>
    </div>
  `);
};
