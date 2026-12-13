// shared/catalog-data.js
// Central API Base URL + Real-Time Server Clock Sync + Cross-Device Data Helpers
(function () {
  const RENDER_API_BASE = 'https://haraya-aklatan-collection-7sb0.onrender.com';
  // Use the live Render + MongoDB backend on ALL devices (including Main PC)
  // Set localStorage.setItem('haraya_use_local_server', '1') only if you intentionally want localhost:3000
  const useLocalOverride = localStorage.getItem('haraya_use_local_server') === '1';
  const host = window.location.hostname;
  window.HARAYA_API_BASE = useLocalOverride
    ? `http://${host || 'localhost'}:3000`
    : RENDER_API_BASE;
})();

// ================= IN-MEMORY CACHES (PREVENTS LOCALSTORAGE QUOTA FREEZES) =================
window._HARAYA_MEMORY_CATALOG = null;
window._HARAYA_CHAPTERS_CACHE = new Map();
window._HARAYA_WIPE_GUARD_UNTIL = 0;

function safeSetLocalJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

function parseBookNumShared(book, fallbackIdx = 0) {
  if (!book || typeof book !== 'object') return fallbackIdx + 1;
  const m = String(book.bookId || '').match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) return n;
  }
  const idNum = parseInt(String(book.id || ''), 10);
  if (!isNaN(idNum) && idNum > 0) return idNum;
  return fallbackIdx + 1;
}

function normalizeBookAuthorsShared(book) {
  if (!book || typeof book !== 'object') return { author: '', authors: [] };
  const rawList = Array.isArray(book.authors)
    ? book.authors
    : String(book.author || '').split(/\s*,\s*|\s*&\s*|\s+and\s+/i);
  const seen = new Set();
  const unique = [];
  rawList.forEach((a) => {
    const clean = String(a || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
  });
  return {
    author: unique.length > 0 ? unique.join(', ') : String(book.author || '').trim(),
    authors: unique
  };
}

function reindexBooksShared(booksArray) {
  const list = Array.isArray(booksArray)
    ? booksArray.filter((b) => b && typeof b === 'object')
    : [];
  const sorted = [...list].sort((a, b) => parseBookNumShared(a) - parseBookNumShared(b));
  return sorted.map((b, idx) => {
    const nextNum = idx + 1;
    const nextBookId = `BK-${String(nextNum).padStart(3, '0')}`;
    const authorFields = normalizeBookAuthorsShared(b);
    return {
      ...b,
      ...authorFields,
      id: nextNum,
      bookId: nextBookId
    };
  });
}

window.stripBookHeavyTextForCache = function (book) {
  if (!book || typeof book !== 'object') return book;
  const copy = { ...book, ...normalizeBookAuthorsShared(book) };
  const chapCount = Array.isArray(book.chapters)
    ? book.chapters.length
    : Number(book.chapterCount) || 0;
  const hasTxt =
    chapCount > 0 ||
    Boolean(book.hasTxtContent) ||
    Boolean(book.bookFileName) ||
    Boolean(book.txtContent || book.fullText || book.manuscriptText);
  delete copy.chapters;
  delete copy.txtContent;
  delete copy.fullText;
  delete copy.manuscriptText;
  delete copy._id;
  copy.chapterCount = chapCount;
  copy.hasTxtContent = hasTxt;
  return copy;
};

// ================= REAL-TIME SERVER CLOCK OFFSET SYNC =================
window._HARAYA_SERVER_OFFSET_MS = Number(
  sessionStorage.getItem('haraya_server_offset_ms') || 0
);

function updateServerClockOffset(serverNowMs, roundTripStartMs, roundTripEndMs) {
  if (typeof serverNowMs !== 'number' || isNaN(serverNowMs)) return;
  const midpoint =
    typeof roundTripStartMs === 'number' && typeof roundTripEndMs === 'number'
      ? Math.round((roundTripStartMs + roundTripEndMs) / 2)
      : Date.now();
  const offset = serverNowMs - midpoint;
  window._HARAYA_SERVER_OFFSET_MS = offset;
  try {
    sessionStorage.setItem('haraya_server_offset_ms', String(offset));
  } catch (e) {}
}

window.getRealNowMs = function () {
  return Date.now() + (Number(window._HARAYA_SERVER_OFFSET_MS) || 0);
};

window.getRealNow = function () {
  return new Date(window.getRealNowMs());
};

window.syncServerTime = async function () {
  try {
    const t0 = Date.now();
    const res = await fetch(`${window.HARAYA_API_BASE}/api/server-time?_=${t0}`, {
      cache: 'no-store'
    });
    const t1 = Date.now();
    if (!res.ok) return;
    const data = await res.json();
    if (data && typeof data.now === 'number') {
      updateServerClockOffset(data.now, t0, t1);
    }
  } catch (e) {}
};

const DEFAULT_PRICING_TIERS = [
  { duration: '7 Days', days: 7, price: 85 },
  { duration: '15 Days', days: 15, price: 150 },
  { duration: '30 Days', days: 30, price: 250 },
  { duration: '60 Days', days: 60, price: 450 },
  { duration: '90 Days', days: 90, price: 600 }
];

const DEFAULT_SHARED_CATEGORIES = [];

// ================= SAFE NON-DESTRUCTIVE SYNC HELPERS =================
function readLocalJSONArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function extractValidDobShared(u) {
  if (!u || typeof u !== 'object') return '';
  const candidates = [u.dob, u.dateOfBirth, u.birthDate, u.birthdate, u.birthday, u.bday];
  for (let i = 0; i < candidates.length; i++) {
    const clean = String(candidates[i] || '').trim();
    if (clean && !/^verified\s*dob$/i.test(clean) && !/^n\/a$/i.test(clean)) {
      return clean;
    }
  }
  return '';
}

function parseSharedDateMs(val) {
  if (!val) return NaN;
  if (typeof val === 'number') return isNaN(val) ? NaN : val;
  const ms = new Date(String(val).trim()).getTime();
  return isNaN(ms) ? NaN : ms;
}

function cleanUserFieldsNonEmpty(u) {
  return Object.fromEntries(
    Object.entries(u || {}).filter(
      ([k, v]) => k !== '_recordKey' && v !== undefined && v !== null && v !== ''
    )
  );
}

function mergeTwoUsersSafe(a, b) {
  const msA = parseSharedDateMs(a && (a.signupDate || a.createdAt));
  const msB = parseSharedDateMs(b && (b.signupDate || b.createdAt));
  const dobA = extractValidDobShared(a);
  const dobB = extractValidDobShared(b);

  let primary = b;
  let secondary = a;
  if (!isNaN(msA) && !isNaN(msB)) {
    if (msA > msB) {
      primary = a;
      secondary = b;
    } else if (msA === msB && dobA && !dobB) {
      primary = a;
      secondary = b;
    }
  } else if (dobA && !dobB) {
    primary = a;
    secondary = b;
  }

  const merged = {
    ...cleanUserFieldsNonEmpty(secondary),
    ...cleanUserFieldsNonEmpty(primary)
  };

  const resolvedDob =
    dobA || dobB || extractValidDobShared(primary) || extractValidDobShared(secondary);
  if (resolvedDob) {
    merged.dob = resolvedDob;
    const birthMs = parseSharedDateMs(resolvedDob);
    if (!isNaN(birthMs)) {
      const birth = new Date(birthMs);
      const today = window.getRealNow();
      let age = today.getFullYear() - birth.getFullYear();
      if (
        today.getMonth() < birth.getMonth() ||
        (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
      ) {
        age--;
      }
      if (age >= 0 && age <= 120) merged.age = String(age);
    }
  }

  if ((secondary && secondary.guardian) || (primary && primary.guardian)) {
    merged.guardian = {
      ...cleanUserFieldsNonEmpty(secondary && secondary.guardian),
      ...cleanUserFieldsNonEmpty(primary && primary.guardian)
    };
  }

  if ((secondary && secondary.minor) || (primary && primary.minor)) {
    merged.minor = {
      ...cleanUserFieldsNonEmpty(secondary && secondary.minor),
      ...cleanUserFieldsNonEmpty(primary && primary.minor)
    };
  }

  delete merged._recordKey;
  return merged;
}

function normalizeUsersFromServer(serverUsers) {
  const map = new Map();
  const addUser = (u) => {
    if (!u || typeof u !== 'object') return;
    const cid = String(u.customerId || u.userId || '').trim().toUpperCase();
    const uname = String(u.username || '').replace(/^@+/, '').trim().toLowerCase();
    const key = cid ? `ID:${cid}` : uname ? `USER:${uname}` : '';
    if (!key) return;
    if (!map.has(key)) {
      const copy = { ...u };
      delete copy._recordKey;
      map.set(key, copy);
    } else {
      map.set(key, mergeTwoUsersSafe(map.get(key), u));
    }
  };
  (Array.isArray(serverUsers) ? serverUsers : []).forEach(addUser);
  return Array.from(map.values());
}

function mergeSubmissionsFromServerAndLocal(localSubs, serverSubs) {
  const map = new Map();
  const statusWeight = (st) => {
    const lower = String(st || 'pending').toLowerCase();
    return lower === 'approved' || lower === 'rejected' || lower === 'deleted' ? 2 : 1;
  };
  const upsertSub = (s) => {
    if (!s || !s.submissionId) return;
    const key = String(s.submissionId).trim().toUpperCase();
    if (!map.has(key)) {
      map.set(key, { ...s });
      return;
    }
    const prev = map.get(key);
    const prevW = statusWeight(prev.status);
    const nextW = statusWeight(s.status);
    const prevTs = Number(prev.updatedAt || prev.reviewedAt || prev.submittedAt || 0);
    const nextTs = Number(s.updatedAt || s.reviewedAt || s.submittedAt || 0);
    let primary = prev;
    let secondary = s;
    if (nextW > prevW) {
      primary = s;
      secondary = prev;
    } else if (nextW === prevW && nextTs >= prevTs) {
      primary = s;
      secondary = prev;
    }
    map.set(key, {
      ...cleanUserFieldsNonEmpty(secondary),
      ...cleanUserFieldsNonEmpty(primary),
      chapters:
        Array.isArray(primary.chapters) && primary.chapters.length > 0
          ? primary.chapters
          : secondary.chapters || []
    });
  };
  (Array.isArray(serverSubs) ? serverSubs : []).forEach(upsertSub);
  (Array.isArray(localSubs) ? localSubs : []).forEach(upsertSub);
  return Array.from(map.values()).sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
}

function mergeOrdersFromServerAndLocal(localOrders, serverOrders) {
  const map = new Map();
  const upsertOrd = (o, idx) => {
    if (!o || typeof o !== 'object') return;
    const oid = String(o.orderId || o.id || `ORD-${idx + 1}`).trim().toUpperCase();
    const bid = String(o.bookId || '').trim().toUpperCase();
    const key = `${oid}_${bid}`;
    const prev = map.get(key);
    map.set(key, prev ? { ...prev, ...cleanUserFieldsNonEmpty(o) } : { ...o });
  };
  (Array.isArray(localOrders) ? localOrders : []).forEach(upsertOrd);
  (Array.isArray(serverOrders) ? serverOrders : []).forEach(upsertOrd);
  return Array.from(map.values());
}

function normalizeIncidentStatusShared(rawStatus) {
  const u = String(rawStatus || 'OPEN').trim().toUpperCase().replace(/\s+/g, '_');
  if (u === 'RESOLVED' || u === 'CLOSED' || u === 'DONE') return 'RESOLVED';
  if (u === 'IN_REVIEW' || u === 'REVIEW' || u === 'PENDING') return 'IN_REVIEW';
  return 'OPEN';
}

function mergeIncidentsFromServerAndLocal(localList, serverList) {
  const map = new Map();
  const statusRank = (st) => {
    const u = normalizeIncidentStatusShared(st);
    if (u === 'RESOLVED') return 3;
    if (u === 'IN_REVIEW') return 2;
    return 1;
  };
  const upsert = (item) => {
    if (!item || typeof item !== 'object') return;
    const key = String(item.reportId || item.id || '').trim().toUpperCase();
    if (!key) return;
    const normalizedItem = {
      ...item,
      status: normalizeIncidentStatusShared(item.status)
    };
    const prev = map.get(key);
    if (!prev) {
      map.set(key, normalizedItem);
      return;
    }
    const prevTs = Number(prev.updatedAt || prev.submittedAt || 0);
    const nextTs = Number(normalizedItem.updatedAt || normalizedItem.submittedAt || 0);
    const useIncoming =
      nextTs > prevTs ||
      (nextTs === prevTs && statusRank(normalizedItem.status) >= statusRank(prev.status));
    map.set(
      key,
      useIncoming
        ? { ...prev, ...cleanUserFieldsNonEmpty(normalizedItem) }
        : { ...normalizedItem, ...cleanUserFieldsNonEmpty(prev) }
    );
  };
  (Array.isArray(serverList) ? serverList : []).forEach(upsert);
  (Array.isArray(localList) ? localList : []).forEach(upsert);
  return Array.from(map.values()).sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
}

function canonicalizeReviewBookKeyShared(rawKey) {
  const str = String(rawKey || '').trim().toUpperCase();
  if (!str) return 'BK-001';
  const m = str.match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) return `BK-${String(n).padStart(3, '0')}`;
  }
  return str;
}

function mergeReviewsFromServerAndLocal(localMap, serverMap) {
  const result = {};
  const lObj =
    localMap && typeof localMap === 'object' && !Array.isArray(localMap) ? localMap : {};
  const sObj =
    serverMap && typeof serverMap === 'object' && !Array.isArray(serverMap) ? serverMap : {};

  const byBook = new Map();

  const ingest = (sourceMap) => {
    Object.entries(sourceMap).forEach(([rawBookKey, list]) => {
      if (!Array.isArray(list)) return;
      const bookKey = canonicalizeReviewBookKeyShared(rawBookKey);
      if (!byBook.has(bookKey)) byBook.set(bookKey, new Map());
      const byId = byBook.get(bookKey);

      list.forEach((rev, idx) => {
        if (!rev || typeof rev !== 'object') return;
        const id = String(rev.id || `${bookKey}-REV-${rev.createdAt || idx}`).trim();
        const normalizedRev = { ...rev, id, bookId: rev.bookId || bookKey };
        const prev = byId.get(id);
        if (!prev) {
          byId.set(id, normalizedRev);
          return;
        }
        const prevTs = Number(
          prev.moderatedAt || prev.deletedAt || prev.updatedAt || prev.createdAt || 0
        );
        const nextTs = Number(
          normalizedRev.moderatedAt ||
            normalizedRev.deletedAt ||
            normalizedRev.updatedAt ||
            normalizedRev.createdAt ||
            0
        );
        const merged =
          nextTs >= prevTs ? { ...prev, ...normalizedRev } : { ...normalizedRev, ...prev };
        if (prev.deletedByCustomer || normalizedRev.deletedByCustomer) {
          merged.deletedByCustomer = true;
          merged.hidden = true;
        }
        byId.set(id, merged);
      });
    });
  };

  ingest(sObj);
  ingest(lObj);

  Array.from(byBook.keys())
    .sort()
    .forEach((bookKey) => {
      result[bookKey] = Array.from(byBook.get(bookKey).values()).sort(
        (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
      );
    });

  return result;
}

// ================= CATALOG / BOOKS HELPERS =================
function writeLightweightCatalogCache(booksArray) {
  const continuous = reindexBooksShared(booksArray);
  const lightList = continuous.map(window.stripBookHeavyTextForCache);
  window._HARAYA_MEMORY_CATALOG = lightList;
  try {
    localStorage.removeItem('haraya_books');
  } catch (e) {}
  safeSetLocalJSON('haraya_catalog_data', lightList);
  return lightList;
}

window.getCatalog = function () {
  if (Array.isArray(window._HARAYA_MEMORY_CATALOG)) {
    return window._HARAYA_MEMORY_CATALOG;
  }
  try {
    const raw =
      localStorage.getItem('haraya_catalog_data') ??
      localStorage.getItem('haraya_books');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const reindexed = reindexBooksShared(parsed).map(window.stripBookHeavyTextForCache);
        window._HARAYA_MEMORY_CATALOG = reindexed;
        return reindexed;
      }
    }
  } catch (e) {}
  return [];
};

window.saveCatalog = async function (booksArray) {
  const list = reindexBooksShared(Array.isArray(booksArray) ? booksArray : []);
  writeLightweightCatalogCache(list);
  let serverOk = false;
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
    serverOk = res.ok;
  } catch (e) {
    serverOk = false;
  }
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  return serverOk;
};

window.saveSingleBookToServer = async function (bookObj) {
  if (!bookObj || typeof bookObj !== 'object') {
    return { ok: false, error: 'Invalid book payload.' };
  }
  const normalizedBook = {
    ...bookObj,
    ...normalizeBookAuthorsShared(bookObj)
  };
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/books/upsert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedBook)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || `Server returned HTTP ${res.status}` };
    }
    if (
      normalizedBook.bookId &&
      Array.isArray(normalizedBook.chapters) &&
      normalizedBook.chapters.length > 0
    ) {
      window._HARAYA_CHAPTERS_CACHE.set(String(normalizedBook.bookId).toUpperCase(), {
        bookId: String(normalizedBook.bookId).toUpperCase(),
        title: normalizedBook.title || '',
        bookFileName: normalizedBook.bookFileName || '',
        chapters: normalizedBook.chapters,
        txtContent: normalizedBook.txtContent || ''
      });
    }
    return {
      ok: true,
      book: data.book || window.stripBookHeavyTextForCache(normalizedBook),
      count: data.count
    };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Network error' };
  }
};

window.fetchBookChapters = async function (bookKey, forceRefresh = false) {
  const cleanKey = String(bookKey || '').trim().toUpperCase();
  if (!cleanKey) return null;
  if (!forceRefresh && window._HARAYA_CHAPTERS_CACHE.has(cleanKey)) {
    return window._HARAYA_CHAPTERS_CACHE.get(cleanKey);
  }
  try {
    const res = await fetch(
      `${window.HARAYA_API_BASE}/api/books/${encodeURIComponent(cleanKey)}/chapters?_=${Date.now()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data === 'object') {
      window._HARAYA_CHAPTERS_CACHE.set(cleanKey, data);
      return data;
    }
  } catch (e) {}
  return null;
};

// ================= CATEGORIES & AUTHORS HELPERS =================
window.getCategories = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const raw = localStorage.getItem('haraya_categories');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveCategories = async function (categoriesArray) {
  const list = Array.isArray(categoriesArray) ? categoriesArray : [];
  safeSetLocalJSON('haraya_categories', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categories: list })
    });
  } catch (e) {}
};

window.getAuthors = function () {
  try {
    const raw =
      localStorage.getItem('haraya_authors_data') ||
      localStorage.getItem('haraya_authors');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveAuthors = async function (authorsArray) {
  const list = Array.isArray(authorsArray) ? authorsArray : [];
  safeSetLocalJSON('haraya_authors', list);
  safeSetLocalJSON('haraya_authors_data', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authors: list })
    });
  } catch (e) {}
};

window.saveAuthorProfiles = async function (profilesMap) {
  const clean =
    profilesMap && typeof profilesMap === 'object' && !Array.isArray(profilesMap)
      ? profilesMap
      : {};
  safeSetLocalJSON('haraya_author_profiles_v1', clean);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorProfiles: clean })
    });
  } catch (e) {}
};

window.savePayoutBatches = async function (batchesMap) {
  const clean =
    batchesMap && typeof batchesMap === 'object' && !Array.isArray(batchesMap)
      ? batchesMap
      : {};
  safeSetLocalJSON('haraya_uploader_payout_batches_v1', clean);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payoutBatches: clean })
    });
  } catch (e) {}
};

// ================= USERS HELPERS =================
window.getRegisteredUsers = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const raw = localStorage.getItem('haraya_registered_users');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveRegisteredUsers = async function (usersArray) {
  const list = Array.isArray(usersArray) ? usersArray : [];
  if (list.length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  safeSetLocalJSON('haraya_registered_users', list);
  safeSetLocalJSON('haraya_user_profiles', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
};

// ================= ORDERS & TRANSACTIONS HELPERS =================
window.generateHarayaOrderId = function (customerId, bookId, offset = 0) {
  const custLast3 = String(customerId || '').replace(/\D/g, '').slice(-3).padStart(3, '0');
  const book3 = String(bookId || '').replace(/\D/g, '').slice(-3).padStart(3, '0');
  const existing = typeof window.getOrders === 'function' ? window.getOrders() : [];
  let maxSeq = existing.length;
  existing.forEach((o) => {
    const m = String((o && o.orderId) || '').match(/^ODR-\d{6}(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxSeq) maxSeq = n;
    }
  });
  const nextSeq = String(maxSeq + 1 + offset).padStart(3, '0');
  return `ODR-${custLast3}${book3}${nextSeq}`;
};

window.getOrders = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const raw =
      localStorage.getItem('haraya_orders_data') ||
      localStorage.getItem('haraya_orders');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveOrders = async function (ordersArray) {
  const list = Array.isArray(ordersArray) ? ordersArray : [];
  if (list.length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  safeSetLocalJSON('haraya_orders_data', list);
  safeSetLocalJSON('haraya_orders', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
};

window.recordPermanentTransaction = function (receiptData) {
  if (!receiptData || !Array.isArray(receiptData.items)) return;
  const cleanUser = String(
    receiptData.username || sessionStorage.getItem('loggedInUser') || 'reader'
  )
    .replace(/^@+/, '')
    .trim();
  const key = `haraya_tx_history_${cleanUser}`;
  let existing = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(parsed)) existing = parsed;
  } catch (e) {}

  receiptData.items.forEach((item) => {
    const record = {
      orderId: item.orderId || receiptData.orderId,
      customerId: receiptData.customerId || item.customerId,
      customerName: receiptData.fullName,
      username: cleanUser,
      bookId: item.bookId,
      title: item.title,
      author: item.author,
      genre: item.genre,
      cover: item.cover,
      duration: item.duration,
      days: item.days,
      price: item.price,
      startDateISO: item.startDateISO,
      dueDateISO: item.dueDateISO,
      startReadable: item.startReadable,
      dueReadable: item.dueReadable,
      startAt: item.startAt,
      expiresAt: item.expiresAt,
      paymentMethod: receiptData.paymentMethod || 'QRPh QR',
      paymentRef: receiptData.paymentRef || '',
      createdAt: item.startAt || window.getRealNowMs()
    };
    if (
      !existing.some(
        (tx) => tx && tx.orderId === record.orderId && tx.bookId === record.bookId
      )
    ) {
      existing.unshift(record);
    }
  });
  safeSetLocalJSON(key, existing);
};

// ================= BOOK SUBMISSIONS HELPERS =================
window.getBookSubmissions = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const raw =
      localStorage.getItem('haraya_book_submissions_v1') ||
      localStorage.getItem('haraya_book_submissions');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveBookSubmissions = async function (submissionsArray) {
  const list = Array.isArray(submissionsArray) ? submissionsArray : [];
  if (list.length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  safeSetLocalJSON('haraya_book_submissions_v1', list);
  safeSetLocalJSON('haraya_book_submissions', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
};

// ================= INCIDENTS, REVIEWS & SERVER NOTIFICATIONS HELPERS =================
window.getIncidents = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const raw = localStorage.getItem('haraya_incident_reports_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

window.saveIncidents = async function (incidentsArray) {
  const list = Array.isArray(incidentsArray) ? incidentsArray : [];
  if (list.length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  safeSetLocalJSON('haraya_incident_reports_v1', list);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
};

window.getReviews = function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return {};
  }
  try {
    const raw = localStorage.getItem('haraya_book_reviews_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return {};
};

window.saveReviews = async function (reviewsMap) {
  const mapObj =
    reviewsMap && typeof reviewsMap === 'object' && !Array.isArray(reviewsMap)
      ? reviewsMap
      : {};
  if (Object.keys(mapObj).length > 0) {
    try {
      localStorage.removeItem('haraya_wiped_non_catalog_at');
      localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
    } catch (e) {}
  }
  safeSetLocalJSON('haraya_book_reviews_v1', mapObj);
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mapObj)
    });
  } catch (e) {}
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
};

window.fetchServerNotifications = async function () {
  if (
    localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1' ||
    Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0) > 0
  ) {
    return [];
  }
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/notifications?_=${Date.now()}`, {
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
};

window.pushServerNotification = async function (notifPayload) {
  if (!notifPayload || typeof notifPayload !== 'object') return false;
  try {
    localStorage.removeItem('haraya_wiped_non_catalog_at');
    localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
  } catch (e) {}
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notifPayload)
    });
    return res.ok;
  } catch (e) {
    return false;
  }
};

// ================= BOOK ID, PRICING & CHAPTER HELPERS =================
window.booksMatchId = function (book, key) {
  if (!book || key === undefined || key === null) return false;
  const target = String(key).trim().toUpperCase();
  if (!target) return false;
  const bId = String(book.bookId || '').trim().toUpperCase();
  const numId = String(book.id || '').trim().toUpperCase();
  if (bId === target || numId === target) return true;
  const targetDigits = target.replace(/\D/g, '').replace(/^0+/, '');
  const bookDigits = (bId || numId).replace(/\D/g, '').replace(/^0+/, '');
  return Boolean(targetDigits && bookDigits && targetDigits === bookDigits);
};

window.normalizeBookPricingTiers = function (pricing) {
  if (!Array.isArray(pricing) || pricing.length === 0) {
    return DEFAULT_PRICING_TIERS.map((t) => ({ ...t }));
  }
  return pricing.map((p) => {
    const dur = p.duration || `${p.days || 7} Days`;
    const isMonth = /month/i.test(dur);
    return {
      duration: dur,
      days: parseInt(p.days, 10) || (isMonth ? 30 : parseInt(dur, 10) || 7),
      price: Number(p.price) || 0
    };
  });
};

window.parseHarayaTxtChapters = function (rawText, fallbackTitle) {
  const cleanText = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!cleanText) return [];
  const lines = cleanText.split('\n');
  const headingRegex = /^(?:chapter|episode|ep\.?|ch\.?)\s+([0-9]+|[ivxlcdm]+)\b[:.\-\s]*(.*)$/i;
  const chapters = [];
  let current = null;

  lines.forEach((line) => {
    const trimmed = line.trim();
    const match = trimmed.match(headingRegex);
    if (match) {
      if (current) {
        current.body = current.body.trim();
        chapters.push(current);
      }
      const unitWord = /^ep/i.test(trimmed) ? 'Episode' : 'Chapter';
      const numPart = match[1] ? match[1].trim() : String(chapters.length + 1);
      const subTitle = match[2] ? match[2].trim() : '';
      const baseLabel = `${unitWord} ${numPart}`;
      current = {
        index: chapters.length + 1,
        label: subTitle ? `${baseLabel}: ${subTitle}` : baseLabel,
        title: subTitle || baseLabel,
        body: ''
      };
    } else if (current) {
      current.body += line + '\n';
    } else if (trimmed) {
      current = {
        index: 1,
        label: 'Chapter 1',
        title: fallbackTitle || 'Chapter 1',
        body: line + '\n'
      };
    }
  });

  if (current) {
    current.body = current.body.trim();
    chapters.push(current);
  }
  if (!chapters.length && cleanText) {
    chapters.push({
      index: 1,
      label: 'Chapter 1',
      title: fallbackTitle || 'Chapter 1',
      body: cleanText
    });
  }
  return chapters;
};

// ================= DATE, EXPIRATION & ACCOUNT LIFECYCLE HELPERS =================
window.formatLocalDateTime = function (ts) {
  if (!ts) return 'N/A';
  const d = ts instanceof Date ? ts : new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
};

window.formatLocalISODate = function (dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj || window.getRealNowMs());
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
};

window.computeRentalExpiresAt = function (startMs, durationOrDays) {
  const base = Number(startMs) || window.getRealNowMs();
  if (typeof durationOrDays === 'string' && /month/i.test(durationOrDays)) {
    const months = parseInt(durationOrDays, 10) || 1;
    const due = new Date(base);
    const origDay = due.getDate();
    due.setMonth(due.getMonth() + months);
    if (due.getDate() < origDay) due.setDate(0);
    return due.getTime();
  }
  const days =
    typeof durationOrDays === 'number'
      ? durationOrDays
      : parseInt(durationOrDays, 10) || 7;
  return base + days * 86400000;
};

window.resolveOrderTimestamps = function (order) {
  if (!order) return { startAt: NaN, expiresAt: NaN };
  let startAt = typeof order.startAt === 'number' ? order.startAt : NaN;
  if (isNaN(startAt) && (order.date || order.startDateISO || order.createdAt)) {
    const parsedStart = new Date(order.date || order.startDateISO || order.createdAt).getTime();
    if (!isNaN(parsedStart)) startAt = parsedStart;
  }
  let expiresAt = typeof order.expiresAt === 'number' ? order.expiresAt : NaN;
  if (isNaN(expiresAt) && typeof order.expiresAt === 'string' && order.expiresAt.trim()) {
    const parsedExp = new Date(order.expiresAt).getTime();
    if (!isNaN(parsedExp)) expiresAt = parsedExp;
  }
  if (isNaN(expiresAt) && (order.dueDate || order.dueDateISO)) {
    const rawDue = String(order.dueDate || order.dueDateISO).trim();
    const isoOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDue);
    if (isoOnly) {
      expiresAt = new Date(
        parseInt(isoOnly[1], 10),
        parseInt(isoOnly[2], 10) - 1,
        parseInt(isoOnly[3], 10),
        23,
        59,
        59,
        999
      ).getTime();
    } else {
      const parsedDue = new Date(rawDue).getTime();
      if (!isNaN(parsedDue)) expiresAt = parsedDue;
    }
  }
  if (isNaN(expiresAt) && !isNaN(startAt)) {
    expiresAt = window.computeRentalExpiresAt(startAt, order.duration || order.days || 7);
  }
  return { startAt, expiresAt };
};

window.isOrderExpired = function (order, nowMs = window.getRealNowMs()) {
  if (!order) return false;
  const st = String(order.status || '').trim().toLowerCase();
  if (st === 'expired' || st === 'overdue') return true;
  const { expiresAt } = window.resolveOrderTimestamps(order);
  return !isNaN(expiresAt) && nowMs >= expiresAt;
};

window.syncCurrentUserAgeStatus = function () {
  const dob = sessionStorage.getItem('loggedInDOB') || '';
  let age = parseInt(sessionStorage.getItem('verifiedAge') || '18', 10);
  if (dob && !/verified/i.test(dob)) {
    const dt = new Date(dob);
    if (!isNaN(dt.getTime())) {
      const today = window.getRealNow();
      let calc = today.getFullYear() - dt.getFullYear();
      if (
        today.getMonth() < dt.getMonth() ||
        (today.getMonth() === dt.getMonth() && today.getDate() < dt.getDate())
      ) {
        calc--;
      }
      if (calc >= 0 && calc <= 130) {
        age = calc;
        sessionStorage.setItem('verifiedAge', String(age));
      }
    }
  }
  const isMinor = !isNaN(age) && age < 18;
  const ageGroup = isMinor ? 'MINOR' : 'ADULT';
  sessionStorage.setItem('ageGroup', ageGroup);
  return { age: isNaN(age) ? 18 : age, ageGroup, isMinor };
};

window.processExpiredPendingDeletions = async function () {
  const users = window.getRegisteredUsers();
  if (!Array.isArray(users) || users.length === 0) return;
  const now = window.getRealNowMs();
  const remaining = [];
  const newlyDeleted = [];

  users.forEach((u) => {
    if (!u) return;
    if (u.pendingDeletion && u.deletionScheduledAt) {
      const schedMs = new Date(u.deletionScheduledAt).getTime();
      if (!isNaN(schedMs) && now >= schedMs) {
        newlyDeleted.push({
          ...u,
          pendingDeletion: false,
          accountStatus: 'NOT_ACTIVATED',
          isActivated: false,
          deletedAt: new Date(now).toISOString(),
          deactivatedAt: new Date(now).toISOString()
        });
        return;
      }
    }
    remaining.push(u);
  });

  if (newlyDeleted.length > 0) {
    try {
      const prevDeleted = JSON.parse(localStorage.getItem('haraya_deleted_accounts') || '[]');
      safeSetLocalJSON('haraya_deleted_accounts', [
        ...(Array.isArray(prevDeleted) ? prevDeleted : []),
        ...newlyDeleted
      ]);
    } catch (e) {}
    await window.saveRegisteredUsers(remaining);
  }
};

// ================= NON-CATALOG WIPE & FULL RESET HELPERS =================
function clearNonCatalogLocalKeys() {
  const nonCatalogExact = [
    'haraya_orders_data',
    'haraya_orders',
    'haraya_book_submissions_v1',
    'haraya_book_submissions',
    'haraya_registered_users',
    'haraya_user_profiles',
    'haraya_deleted_accounts',
    'haraya_incident_reports_v1',
    'haraya_incidents',
    'haraya_book_reviews_v1',
    'haraya_reviews',
    'haraya_direct_notifications_v1',
    'haraya_sent_direct_notifications_v1',
    'haraya_notifications',
    'haraya_wishlists',
    'haraya_user_library_v1',
    'haraya_categories',
    'haraya_uploader_payout_batches_v1'
  ];
  nonCatalogExact.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  });
  try {
    Object.keys(localStorage).forEach((key) => {
      if (
        /^haraya_(?:tx_history_|avatar_|notifs_|activity_log_|guardian_pin_|guardian_unlocked_|settings_prefs_|upload_draft_|annual_activation_)/i.test(
          key
        )
      ) {
        localStorage.removeItem(key);
      }
    });
  } catch (e) {}
}

function clearLocalWipeFlags() {
  try {
    localStorage.removeItem('haraya_wiped_non_catalog_at');
    localStorage.removeItem('haraya_seen_non_catalog_wipe_at');
    localStorage.removeItem('haraya_permanent_wipe_books_authors_only');
  } catch (e) {}
}

window.wipeNonCatalogRecords = async function () {
  const wipedAt = Date.now();
  window._HARAYA_WIPE_GUARD_UNTIL = wipedAt + 86400000;
  try {
    localStorage.setItem('haraya_wiped_non_catalog_at', String(wipedAt));
    localStorage.setItem('haraya_seen_non_catalog_wipe_at', String(wipedAt));
    localStorage.setItem('haraya_permanent_wipe_books_authors_only', '1');
  } catch (e) {}

  clearNonCatalogLocalKeys();

  let serverWipeAt = wipedAt;
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/wipe-non-catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceWipe: true, wipedAt })
    });
    if (res && res.ok) {
      const data = await res.json().catch(() => ({}));
      if (Number(data && data.wipedNonCatalogAt) > 0) {
        serverWipeAt = Number(data.wipedNonCatalogAt);
      }
    }
  } catch (e) {}

  const endpoints = [
    '/api/users',
    '/api/orders',
    '/api/submissions',
    '/api/incidents',
    '/api/notifications',
    '/api/reviews'
  ];
  for (const path of endpoints) {
    try {
      await fetch(`${window.HARAYA_API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceWipe: true })
      });
    } catch (e) {}
  }

  try {
    localStorage.setItem('haraya_wiped_non_catalog_at', String(serverWipeAt));
    localStorage.setItem('haraya_seen_non_catalog_wipe_at', String(serverWipeAt));
  } catch (e) {}

  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  return { success: true, wipedAt: serverWipeAt };
};

function clearDeviceHarayaStorage() {
  window._HARAYA_MEMORY_CATALOG = [];
  window._HARAYA_CHAPTERS_CACHE.clear();
  const exactKeys = [
    'haraya_catalog_data',
    'haraya_books',
    'haraya_orders_data',
    'haraya_orders',
    'haraya_book_submissions_v1',
    'haraya_book_submissions',
    'haraya_categories',
    'haraya_authors_data',
    'haraya_authors',
    'haraya_author_profiles_v1',
    'haraya_uploader_payout_batches_v1',
    'haraya_registered_users',
    'haraya_user_profiles',
    'haraya_deleted_accounts',
    'haraya_incident_reports_v1',
    'haraya_book_reviews_v1',
    'haraya_direct_notifications_v1',
    'haraya_sent_direct_notifications_v1',
    'haraya_notifications',
    'haraya_user_library_v1'
  ];
  exactKeys.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  });
  try {
    Object.keys(localStorage).forEach((key) => {
      if (
        key !== 'haraya_seen_server_reset_at' &&
        /^haraya_(?:tx_history_|avatar_|notifs_|activity_log_|guardian_pin_|guardian_unlocked_|settings_prefs_|upload_draft_)/i.test(
          key
        )
      ) {
        localStorage.removeItem(key);
      }
    });
  } catch (e) {}
  try {
    sessionStorage.clear();
  } catch (e) {}
}

window.resetAllSystemRecords = async function () {
  const nowTs = Date.now();
  try {
    localStorage.setItem('haraya_seen_server_reset_at', String(nowTs));
    sessionStorage.setItem('haraya_just_reset_at', String(nowTs));
  } catch (e) {}
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}/api/reset-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      const serverResetAt = Number(data && data.resetAt) || nowTs;
      try {
        localStorage.setItem('haraya_seen_server_reset_at', String(serverResetAt));
      } catch (e) {}
    }
  } catch (e) {}
  clearDeviceHarayaStorage();
  try {
    const latestReset =
      localStorage.getItem('haraya_seen_server_reset_at') || String(nowTs);
    sessionStorage.setItem('haraya_just_reset_at', String(Date.now()));
    localStorage.setItem('haraya_seen_server_reset_at', latestReset);
  } catch (e) {}
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  return { success: true };
};

// ================= BACKGROUND SERVER SYNC =================
async function safeBackgroundPost(endpoint, bodyObj) {
  try {
    const res = await fetch(`${window.HARAYA_API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj)
    });
    return Boolean(res && res.ok);
  } catch (e) {
    return false;
  }
}

window.isPermanentBooksAuthorsOnly = function () {
  try {
    return localStorage.getItem('haraya_permanent_wipe_books_authors_only') === '1';
  } catch (e) {
    return false;
  }
};

window.syncDatabaseFromServer = async function () {
  try {
    const justResetAt = Number(sessionStorage.getItem('haraya_just_reset_at') || 0);
    if (justResetAt > 0 && Date.now() - justResetAt < 4000) {
      return;
    }
    if (Date.now() < (Number(window._HARAYA_WIPE_GUARD_UNTIL) || 0)) {
      return;
    }

    const t0 = Date.now();
    const res = await fetch(`${window.HARAYA_API_BASE}/api/database?_=${t0}`, {
      cache: 'no-store'
    });
    const t1 = Date.now();
    if (!res.ok) return;
    const db = await res.json();
    if (!db || typeof db !== 'object') return;

    if (typeof db.serverTime === 'number') {
      updateServerClockOffset(db.serverTime, t0, t1);
    }

    const serverWipeAt = Number(db.wipedNonCatalogAt) || 0;
    const seenWipeAt = Number(localStorage.getItem('haraya_seen_non_catalog_wipe_at') || 0);
    if (serverWipeAt > 0 && serverWipeAt > seenWipeAt) {
      clearNonCatalogLocalKeys();
      try {
        localStorage.setItem('haraya_seen_non_catalog_wipe_at', String(serverWipeAt));
        localStorage.setItem('haraya_wiped_non_catalog_at', String(serverWipeAt));
        localStorage.setItem('haraya_permanent_wipe_books_authors_only', '1');
      } catch (e) {}
    } else if (serverWipeAt === 0) {
      const hasAnyNonCatalogOnServer =
        (Array.isArray(db.users) && db.users.length > 0) ||
        (Array.isArray(db.orders) && db.orders.length > 0) ||
        (Array.isArray(db.submissions) && db.submissions.length > 0) ||
        (Array.isArray(db.incidents) && db.incidents.length > 0) ||
        (Array.isArray(db.notifications) && db.notifications.length > 0) ||
        (db.reviews &&
          typeof db.reviews === 'object' &&
          !Array.isArray(db.reviews) &&
          Object.keys(db.reviews).length > 0);
      if (hasAnyNonCatalogOnServer) {
        clearLocalWipeFlags();
      }
    }

    const permanentBooksAuthorsOnly = window.isPermanentBooksAuthorsOnly();
    const wipedAt = Number(localStorage.getItem('haraya_wiped_non_catalog_at') || 0);
    const keepNonCatalogEmpty = permanentBooksAuthorsOnly || wipedAt > 0;

    const serverResetAt = Number(db.lastResetAt) || 0;
    const seenResetAt = Number(localStorage.getItem('haraya_seen_server_reset_at') || 0);
    if (serverResetAt > 0 && serverResetAt > seenResetAt) {
      clearDeviceHarayaStorage();
      try {
        localStorage.setItem('haraya_seen_server_reset_at', String(serverResetAt));
      } catch (e) {}
    }

    // 1. Users
    if (Array.isArray(db.users)) {
      const serverUsers = normalizeUsersFromServer(db.users);
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && serverUsers.length > 0)) {
        if (serverUsers.length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_registered_users', serverUsers);
        safeSetLocalJSON('haraya_user_profiles', serverUsers);
      } else {
        localStorage.removeItem('haraya_registered_users');
        localStorage.removeItem('haraya_user_profiles');
      }
    }

    // 2. Orders
    if (Array.isArray(db.orders)) {
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && db.orders.length > 0)) {
        const localOrders = keepNonCatalogEmpty ? [] : readLocalJSONArray('haraya_orders_data');
        const mergedOrders = mergeOrdersFromServerAndLocal(localOrders, db.orders);
        if (mergedOrders.length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_orders_data', mergedOrders);
        safeSetLocalJSON('haraya_orders', mergedOrders);
        if (!keepNonCatalogEmpty && mergedOrders.length > db.orders.length) {
          await safeBackgroundPost('/api/orders', mergedOrders);
        }
      } else {
        localStorage.removeItem('haraya_orders_data');
        localStorage.removeItem('haraya_orders');
      }
    }

    // 3. Keep Authors (and Books) intact
    if (Array.isArray(db.authors)) {
      safeSetLocalJSON('haraya_authors', db.authors);
      safeSetLocalJSON('haraya_authors_data', db.authors);
    }
    if (
      db.authorProfiles &&
      typeof db.authorProfiles === 'object' &&
      !Array.isArray(db.authorProfiles)
    ) {
      safeSetLocalJSON('haraya_author_profiles_v1', db.authorProfiles);
    }
    if (
      db.payoutBatches &&
      typeof db.payoutBatches === 'object' &&
      !Array.isArray(db.payoutBatches)
    ) {
      if (
        !keepNonCatalogEmpty ||
        (!permanentBooksAuthorsOnly && Object.keys(db.payoutBatches).length > 0)
      ) {
        safeSetLocalJSON('haraya_uploader_payout_batches_v1', db.payoutBatches);
      } else {
        localStorage.removeItem('haraya_uploader_payout_batches_v1');
      }
    }
    if (!permanentBooksAuthorsOnly && Array.isArray(db.categories)) {
      safeSetLocalJSON('haraya_categories', db.categories);
    }

    // 4. Submissions
    if (Array.isArray(db.submissions)) {
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && db.submissions.length > 0)) {
        const localSubs = keepNonCatalogEmpty ? [] : readLocalJSONArray('haraya_book_submissions_v1');
        const mergedSubs = mergeSubmissionsFromServerAndLocal(localSubs, db.submissions);
        if (mergedSubs.length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_book_submissions_v1', mergedSubs);
        safeSetLocalJSON('haraya_book_submissions', mergedSubs);
        if (!keepNonCatalogEmpty && JSON.stringify(mergedSubs) !== JSON.stringify(db.submissions)) {
          await safeBackgroundPost('/api/submissions', mergedSubs);
        }
      } else {
        localStorage.removeItem('haraya_book_submissions_v1');
        localStorage.removeItem('haraya_book_submissions');
      }
    }

    // 5. Incidents
    if (Array.isArray(db.incidents)) {
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && db.incidents.length > 0)) {
        const localIncidents = keepNonCatalogEmpty
          ? []
          : readLocalJSONArray('haraya_incident_reports_v1');
        const mergedIncidents = mergeIncidentsFromServerAndLocal(localIncidents, db.incidents);
        if (mergedIncidents.length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_incident_reports_v1', mergedIncidents);
        if (
          !keepNonCatalogEmpty &&
          JSON.stringify(mergedIncidents) !== JSON.stringify(db.incidents)
        ) {
          await safeBackgroundPost('/api/incidents', mergedIncidents);
        }
      } else {
        localStorage.removeItem('haraya_incident_reports_v1');
        localStorage.removeItem('haraya_incidents');
      }
    }

    // 6. Reviews
    if (db.reviews && typeof db.reviews === 'object' && !Array.isArray(db.reviews)) {
      const hasServerReviews = Object.keys(db.reviews).length > 0;
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && hasServerReviews)) {
        const localReviews = keepNonCatalogEmpty ? {} : window.getReviews();
        const mergedReviews = mergeReviewsFromServerAndLocal(localReviews, db.reviews);
        if (Object.keys(mergedReviews).length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_book_reviews_v1', mergedReviews);
        if (
          !keepNonCatalogEmpty &&
          JSON.stringify(mergedReviews) !== JSON.stringify(db.reviews)
        ) {
          await safeBackgroundPost('/api/reviews', mergedReviews);
        }
      } else {
        localStorage.removeItem('haraya_book_reviews_v1');
        localStorage.removeItem('haraya_reviews');
      }
    }

    // 7. Notifications
    if (Array.isArray(db.notifications)) {
      if (!keepNonCatalogEmpty || (!permanentBooksAuthorsOnly && db.notifications.length > 0)) {
        if (db.notifications.length > 0) {
          clearLocalWipeFlags();
        }
        safeSetLocalJSON('haraya_direct_notifications_v1', db.notifications);
        safeSetLocalJSON('haraya_notifications', db.notifications);
      } else {
        localStorage.removeItem('haraya_direct_notifications_v1');
        localStorage.removeItem('haraya_sent_direct_notifications_v1');
        localStorage.removeItem('haraya_notifications');
      }
    }

    // 8. Sync Books last (lightweight metadata + in-memory cache)
    if (Array.isArray(db.books)) {
      writeLightweightCatalogCache(db.books);
    }

    window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  } catch (e) {}
};

let _lastHarayaSyncMs = 0;
function throttledSync(minGapMs = 120000) {
  const now = Date.now();
  if (now - _lastHarayaSyncMs < minGapMs) return;
  _lastHarayaSyncMs = now;
  window.syncDatabaseFromServer();
}

window.syncServerTime();
throttledSync(0);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    throttledSync(120000);
  }
});
