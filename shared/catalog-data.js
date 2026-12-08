// shared/catalog-data.js
// Central API Base URL + Real-Time Server Clock Sync + Cross-Device Data Helpers

(function () {
  const RENDER_API_BASE = 'https://haraya-aklatan-collection-1.onrender.com';
  const host = window.location.hostname;
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    window.location.protocol === 'file:' ||
    /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

  window.HARAYA_API_BASE = isLocal
    ? `http://${host || 'localhost'}:3000`
    : RENDER_API_BASE;
})();

// ================= REAL-TIME SERVER CLOCK OFFSET SYNC =================
window.__HARAYA_SERVER_OFFSET_MS = Number(
  sessionStorage.getItem('haraya_server_offset_ms') || 0
);

function updateServerClockOffset(serverNowMs, roundTripStartMs, roundTripEndMs) {
  if (typeof serverNowMs !== 'number' || isNaN(serverNowMs)) return;
  const midpoint =
    typeof roundTripStartMs === 'number' && typeof roundTripEndMs === 'number'
      ? Math.round((roundTripStartMs + roundTripEndMs) / 2)
      : Date.now();
  const offset = serverNowMs - midpoint;
  window.__HARAYA_SERVER_OFFSET_MS = offset;
  try {
    sessionStorage.setItem('haraya_server_offset_ms', String(offset));
  } catch (e) {}
}

window.getRealNowMs = function () {
  return Date.now() + (Number(window.__HARAYA_SERVER_OFFSET_MS) || 0);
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

const DEFAULT_SHARED_BOOKS = [
  {
    id: 1,
    bookId: 'BK-001',
    title: 'Noli Me Tángere',
    author: 'José Rizal',
    genre: 'Classic',
    category: 'Classic',
    published: '1887',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400',
    desc: "José Rizal's foundational 1887 novel exposing the inequities of Spanish colonial rule in the Philippines through the homecoming of Crisostomo Ibarra.",
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 2,
    bookId: 'BK-002',
    title: 'El Filibusterismo',
    author: 'José Rizal',
    genre: 'Classic',
    category: 'Classic',
    published: '1891',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=400',
    desc: 'The darker, revolutionary sequel to Noli Me Tángere following the mysterious jeweler Simoun as he plots to upend colonial society.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 3,
    bookId: 'BK-003',
    title: 'Florante at Laura',
    author: 'Francisco Balagtas',
    genre: 'Poetry',
    category: 'Poetry',
    published: '1838',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1476275466078-4007374efbbe?auto=format&fit=crop&q=80&w=400',
    desc: 'A masterwork of Tagalog metrical romance (awit) chronicling love, betrayal, and justice in the kingdom of Albania.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 4,
    bookId: 'BK-004',
    title: 'Ibong Adarna',
    author: 'José de la Cruz',
    genre: 'Folklore',
    category: 'Folklore',
    published: '1850',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&q=80&w=400',
    desc: 'The beloved corrido about three princes of Berbania on a quest to capture the mythical singing bird whose song cures the king.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 5,
    bookId: 'BK-005',
    title: 'Mga Ibong Mandaragit',
    author: 'Amado V. Hernandez',
    genre: 'Historical Fiction',
    category: 'Historical Fiction',
    published: '1969',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&q=80&w=400',
    desc: 'A powerful socio-political novel set after World War II exploring agrarian reform, social justice, and national awakening.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 6,
    bookId: 'BK-006',
    title: "Dekada '70",
    author: 'Lualhati Bautista',
    genre: 'History',
    category: 'History',
    published: '1983',
    mature: true,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400',
    desc: 'The story of Amanda Bartolome and her family navigating love, conscience, and awakening during the Martial Law era in the 1970s.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 7,
    bookId: 'BK-007',
    title: 'Banaag at Sikat',
    author: 'Lope K. Santos',
    genre: 'Classic',
    category: 'Classic',
    published: '1906',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=400',
    desc: 'A landmark Tagalog novel weaving romance with early 20th-century labor movements and social consciousness.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 8,
    bookId: 'BK-008',
    title: 'Po-on (Dusk)',
    author: 'F. Sionil José',
    genre: 'Historical Fiction',
    category: 'Historical Fiction',
    published: '1984',
    mature: false,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1481627834876-67833e8f5570?auto=format&fit=crop&q=80&w=400',
    desc: "The opening novel of the Rosales Saga following Istak Samson and his family's flight across Luzon during the late 1800s.",
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 9,
    bookId: 'BK-009',
    title: 'Smaller and Smaller Circles',
    author: 'F.H. Batacan',
    genre: 'Mystery',
    category: 'Mystery',
    published: '2002',
    mature: true,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1507842229356-51c61504d3ab?auto=format&fit=crop&q=80&w=400',
    desc: 'Two Jesuit priests use forensic science to track down a serial killer in Payatas, Manila in this award-winning crime novel.',
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  },
  {
    id: 10,
    bookId: 'BK-010',
    title: 'Ilustrado',
    author: 'Miguel Syjuco',
    genre: 'Contemporary',
    category: 'Contemporary',
    published: '2008',
    mature: true,
    available: true,
    uploadedBy: 'developer',
    cover: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&q=80&w=400',
    desc: "A literary mystery spanning 150 years of Philippine history as a young writer investigates his mentor's sudden death.",
    pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
  }
];

const DEFAULT_SHARED_CATEGORIES = [
  'Classic',
  'Poetry',
  'Folklore',
  'Historical Fiction',
  'History',
  'Mystery',
  'Contemporary'
];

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

  const resolvedDob = extractValidDobShared(primary) || extractValidDobShared(secondary);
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

  if (secondary && secondary.guardian || primary && primary.guardian) {
    merged.guardian = {
      ...cleanUserFieldsNonEmpty(secondary && secondary.guardian),
      ...cleanUserFieldsNonEmpty(primary && primary.guardian)
    };
  }
  if (secondary && secondary.minor || primary && primary.minor) {
    merged.minor = {
      ...cleanUserFieldsNonEmpty(secondary && secondary.minor),
      ...cleanUserFieldsNonEmpty(primary && primary.minor)
    };
  }

  delete merged._recordKey;
  return merged;
}

function mergeUsersFromServerAndLocal(localUsers, serverUsers) {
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
  (Array.isArray(localUsers) ? localUsers : []).forEach(addUser);
  (Array.isArray(serverUsers) ? serverUsers : []).forEach(addUser);
  return Array.from(map.values());
}

function mergeSubmissionsFromServerAndLocal(localSubs, serverSubs) {
  const map = new Map();
  const statusWeight = (st) => {
    const lower = String(st || 'pending').toLowerCase();
    return lower === 'approved' || lower === 'rejected' ? 2 : 1;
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
    const primary = nextW >= prevW ? s : prev;
    const secondary = nextW >= prevW ? prev : s;
    map.set(key, {
      ...cleanUserFieldsNonEmpty(secondary),
      ...cleanUserFieldsNonEmpty(primary),
      chapters:
        Array.isArray(primary.chapters) && primary.chapters.length > 0
          ? primary.chapters
          : secondary.chapters || []
    });
  };
  (Array.isArray(localSubs) ? localSubs : []).forEach(upsertSub);
  (Array.isArray(serverSubs) ? serverSubs : []).forEach(upsertSub);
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

// ================= CATALOG / BOOKS HELPERS =================
window.getCatalog = function () {
  try {
    const raw =
      localStorage.getItem('haraya_catalog_data') ??
      localStorage.getItem('haraya_books');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  try {
    localStorage.setItem('haraya_catalog_data', JSON.stringify(DEFAULT_SHARED_BOOKS));
    localStorage.setItem('haraya_books', JSON.stringify(DEFAULT_SHARED_BOOKS));
  } catch (e) {}
  return DEFAULT_SHARED_BOOKS.map((b) => ({ ...b }));
};

window.saveCatalog = async function (booksArray) {
  const list = Array.isArray(booksArray) ? booksArray : [];
  try {
    localStorage.setItem('haraya_catalog_data', JSON.stringify(list));
    localStorage.setItem('haraya_books', JSON.stringify(list));
  } catch (e) {}
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
  window.dispatchEvent(new CustomEvent('harayaDataSynced'));
};

// ================= CATEGORIES & AUTHORS HELPERS =================
window.getCategories = function () {
  try {
    const raw = localStorage.getItem('haraya_categories');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [...DEFAULT_SHARED_CATEGORIES];
};

window.saveCategories = async function (categoriesArray) {
  const list = Array.isArray(categoriesArray) ? categoriesArray : [];
  try {
    localStorage.setItem('haraya_categories', JSON.stringify(list));
  } catch (e) {}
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
  try {
    localStorage.setItem('haraya_authors', JSON.stringify(list));
    localStorage.setItem('haraya_authors_data', JSON.stringify(list));
  } catch (e) {}
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/catalog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authors: list })
    });
  } catch (e) {}
};

// ================= USERS HELPERS =================
window.getRegisteredUsers = function () {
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
  try {
    localStorage.setItem('haraya_registered_users', JSON.stringify(list));
    localStorage.setItem('haraya_user_profiles', JSON.stringify(list));
  } catch (e) {}
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
};

// ================= ORDERS & TRANSACTIONS HELPERS =================
window.getOrders = function () {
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
  try {
    localStorage.setItem('haraya_orders_data', JSON.stringify(list));
    localStorage.setItem('haraya_orders', JSON.stringify(list));
  } catch (e) {}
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
      customerId: receiptData.customerId,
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
    if (!existing.some((tx) => tx && tx.orderId === record.orderId && tx.bookId === record.bookId)) {
      existing.unshift(record);
    }
  });

  try {
    localStorage.setItem(key, JSON.stringify(existing));
  } catch (e) {}
};

// ================= BOOK SUBMISSIONS HELPERS =================
window.getBookSubmissions = function () {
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
  try {
    localStorage.setItem('haraya_book_submissions_v1', JSON.stringify(list));
    localStorage.setItem('haraya_book_submissions', JSON.stringify(list));
  } catch (e) {}
  try {
    await fetch(`${window.HARAYA_API_BASE}/api/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    });
  } catch (e) {}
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
      localStorage.setItem(
        'haraya_deleted_accounts',
        JSON.stringify([...(Array.isArray(prevDeleted) ? prevDeleted : []), ...newlyDeleted])
      );
    } catch (e) {}
    await window.saveRegisteredUsers(remaining);
  }
};

// ================= BACKGROUND SERVER SYNC =================
window.syncDatabaseFromServer = async function () {
  try {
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

    if (Array.isArray(db.users)) {
      const localUsers = [
        ...readLocalJSONArray('haraya_user_profiles'),
        ...readLocalJSONArray('haraya_registered_users')
      ];
      const mergedUsers = mergeUsersFromServerAndLocal(localUsers, db.users);
      localStorage.setItem('haraya_registered_users', JSON.stringify(mergedUsers));
      localStorage.setItem('haraya_user_profiles', JSON.stringify(mergedUsers));
    }
    if (Array.isArray(db.books) && db.books.length > 0) {
      localStorage.setItem('haraya_catalog_data', JSON.stringify(db.books));
      localStorage.setItem('haraya_books', JSON.stringify(db.books));
    }
    if (Array.isArray(db.orders)) {
      const localOrders = readLocalJSONArray('haraya_orders_data');
      const mergedOrders = mergeOrdersFromServerAndLocal(localOrders, db.orders);
      localStorage.setItem('haraya_orders_data', JSON.stringify(mergedOrders));
      localStorage.setItem('haraya_orders', JSON.stringify(mergedOrders));
    }
    if (Array.isArray(db.submissions)) {
      const localSubs = readLocalJSONArray('haraya_book_submissions_v1');
      const mergedSubs = mergeSubmissionsFromServerAndLocal(localSubs, db.submissions);
      localStorage.setItem('haraya_book_submissions_v1', JSON.stringify(mergedSubs));
      localStorage.setItem('haraya_book_submissions', JSON.stringify(mergedSubs));
    }
    if (Array.isArray(db.categories) && db.categories.length > 0) {
      localStorage.setItem('haraya_categories', JSON.stringify(db.categories));
    }
    if (Array.isArray(db.authors) && db.authors.length > 0) {
      localStorage.setItem('haraya_authors', JSON.stringify(db.authors));
      localStorage.setItem('haraya_authors_data', JSON.stringify(db.authors));
    }

    window.dispatchEvent(new CustomEvent('harayaDataSynced'));
  } catch (e) {}
};

window.syncServerTime();
window.syncDatabaseFromServer();
setInterval(window.syncDatabaseFromServer, 25000);
