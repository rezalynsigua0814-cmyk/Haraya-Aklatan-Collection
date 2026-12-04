// shared/catalog-data.js
// Central data store & shared helpers for Haraya Aklatan (Frontend + Backend)

window.HARAYA_API_BASE =
  window.HARAYA_API_BASE ||
  (window.location.hostname === 'localhost' ||
   window.location.hostname === '127.0.0.1' ||
   window.location.protocol === 'file:'
    ? `http://${window.location.hostname || 'localhost'}:3000`
    : window.location.origin);

(function () {
  const CATALOG_KEY = 'haraya_catalog_data';
  const CATALOG_LEGACY_KEY = 'haraya_books';
  const CATEGORIES_KEY = 'haraya_categories_data';
  const AUTHORS_KEY = 'haraya_authors_data';
  const USERS_KEY = 'haraya_registered_users';
  const ORDERS_KEY = 'haraya_orders_data';
  const ORDERS_LEGACY_KEY = 'haraya_orders';
  const SUBMISSIONS_KEY = 'haraya_book_submissions_v1';

  const DEFAULT_PRICING_TIERS = [
    { duration: '7 Days', days: 7, price: 85 },
    { duration: '15 Days', days: 15, price: 150 },
    { duration: '30 Days', days: 30, price: 250 },
    { duration: '60 Days', days: 60, price: 450 },
    { duration: '90 Days', days: 90, price: 600 }
  ];

  const DEFAULT_CATEGORIES = [
    'Classic',
    'Poetry',
    'Folklore',
    'Historical Fiction',
    'History',
    'Mystery',
    'Contemporary'
  ];

  window.DEFAULT_SHARED_BOOKS = [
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
      cover: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&q=80&w=400',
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
      cover: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&q=80&w=400',
      desc: "A literary mystery spanning 150 years of Philippine history as a young writer investigates his mentor's sudden death.",
      pricing: DEFAULT_PRICING_TIERS.map((t) => ({ ...t }))
    }
  ];

  function safeReadArray(primaryKey, fallbackKey) {
    try {
      const raw =
        localStorage.getItem(primaryKey) ||
        (fallbackKey ? localStorage.getItem(fallbackKey) : null);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  /* ================= BOOK CATALOG ================= */
  window.getCatalog = function () {
    const list = safeReadArray(CATALOG_KEY, CATALOG_LEGACY_KEY);
    if (list.length > 0) return list;
    const seeded = window.DEFAULT_SHARED_BOOKS.map((b) => ({ ...b }));
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(seeded));
      localStorage.setItem(CATALOG_LEGACY_KEY, JSON.stringify(seeded));
    } catch (e) {}
    return seeded;
  };

  window.saveCatalog = async function (booksArray) {
    const data = Array.isArray(booksArray) ? booksArray : [];
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(data));
      localStorage.setItem(CATALOG_LEGACY_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save catalog:', e);
    }
    try {
      await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (e) {}
    return data;
  };

  /* ================= CATEGORIES ================= */
  window.getCategories = function () {
    const list = safeReadArray(CATEGORIES_KEY);
    if (list.length > 0) return list;
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
    } catch (e) {}
    return [...DEFAULT_CATEGORIES];
  };

  window.saveCategories = async function (categoriesArray) {
    const data = Array.isArray(categoriesArray) ? categoriesArray : [];
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(data));
    } catch (e) {}
    return data;
  };

  /* ================= AUTHORS ================= */
  window.getAuthors = function () {
    return safeReadArray(AUTHORS_KEY);
  };

  window.saveAuthors = async function (authorsArray) {
    const data = Array.isArray(authorsArray) ? authorsArray : [];
    try {
      localStorage.setItem(AUTHORS_KEY, JSON.stringify(data));
    } catch (e) {}
    return data;
  };

  /* ================= REGISTERED USERS ================= */
  window.getRegisteredUsers = function () {
    return safeReadArray(USERS_KEY);
  };

  window.saveRegisteredUsers = async function (usersArray) {
    const data = Array.isArray(usersArray) ? usersArray : [];
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(data));
    } catch (e) {}
    try {
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (e) {}
    return data;
  };

  /* ================= RENTAL ORDERS ================= */
  window.getOrders = function () {
    return safeReadArray(ORDERS_KEY, ORDERS_LEGACY_KEY);
  };

  window.saveOrders = async function (ordersArray) {
    const data = Array.isArray(ordersArray) ? ordersArray : [];
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(data));
      localStorage.setItem(ORDERS_LEGACY_KEY, JSON.stringify(data));
    } catch (e) {}
    try {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (e) {}
    return data;
  };

  /* ================= CUSTOMER BOOK SUBMISSIONS ================= */
  window.getBookSubmissions = function () {
    return safeReadArray(SUBMISSIONS_KEY);
  };

  window.saveBookSubmissions = async function (submissionsArray) {
    const data = Array.isArray(submissionsArray) ? submissionsArray : [];
    try {
      localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save book submissions:', e);
      return false;
    }
    try {
      await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (e) {}
    return true;
  };

  /* ================= BOOK ID & PRICING HELPERS ================= */
  window.getCleanBookId = function (book) {
    if (!book) return 'BK-001';
    const raw = String(book.bookId || '').trim().toUpperCase();
    if (raw.startsWith('BK-')) {
      const digits = raw.replace(/\D/g, '').replace(/^1000*/, '') || String(book.id || 1);
      return `BK-${digits.padStart(3, '0')}`;
    }
    const digits = String(book.id || 1).replace(/\D/g, '') || '1';
    return `BK-${digits.padStart(3, '0')}`;
  };

  window.booksMatchId = function (book, key) {
    if (!book || key === undefined || key === null) return false;
    const target = String(key).trim().toUpperCase();
    if (!target) return false;
    const cleanTarget = target.startsWith('BK-')
      ? `BK-${(target.replace(/\D/g, '').replace(/^1000*/, '') || '1').padStart(3, '0')}`
      : target;
    const bkClean = window.getCleanBookId(book).toUpperCase();
    return (
      String(book.bookId || '').trim().toUpperCase() === target ||
      String(book.id || '').trim().toUpperCase() === target ||
      bkClean === target ||
      bkClean === cleanTarget
    );
  };

  window.normalizeBookPricingTiers = function (pricing) {
    if (!Array.isArray(pricing) || pricing.length === 0) {
      return DEFAULT_PRICING_TIERS.map((t) => ({ ...t }));
    }
    return pricing.map((p) => {
      const dur = p.duration || `${p.days || 7} Days`;
      const isMonth = /month/i.test(dur);
      const days = parseInt(p.days, 10) || (isMonth ? 30 : parseInt(dur, 10) || 7);
      return {
        duration: dur,
        days: days,
        price: Number(p.price) || 0
      };
    });
  };

  /* ================= DATE, TIME & EXPIRATION HELPERS ================= */
  window.formatLocalISODate = function (dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  window.formatLocalDateTime = function (ts) {
    if (!ts) return 'N/A';
    const d = ts instanceof Date ? ts : new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  function parseTimestampFlexible(val, endOfDayIfDateOnly) {
    if (typeof val === 'number' && !isNaN(val)) return val;
    if (!val) return null;
    const str = String(val).trim();
    if (!str) return null;
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (isoDateOnly) {
      const y = parseInt(isoDateOnly[1], 10);
      const m = parseInt(isoDateOnly[2], 10) - 1;
      const day = parseInt(isoDateOnly[3], 10);
      return endOfDayIfDateOnly
        ? new Date(y, m, day, 23, 59, 59, 999).getTime()
        : new Date(y, m, day, 0, 0, 0, 0).getTime();
    }
    const parsed = new Date(str).getTime();
    return isNaN(parsed) ? null : parsed;
  }

  window.resolveOrderTimestamps = function (record) {
    if (!record) return { startAt: null, expiresAt: null };
    const startAt =
      parseTimestampFlexible(record.startAt, false) ||
      parseTimestampFlexible(record.startDateISO || record.date || record.rawDate, false);
    let expiresAt =
      parseTimestampFlexible(record.expiresAt, true) ||
      parseTimestampFlexible(record.dueDateISO || record.dueDate || record.rawDueDate, true);

    if (!expiresAt && startAt && record.duration) {
      const daysMatch = String(record.duration).match(/(\d+)/);
      const days = daysMatch ? parseInt(daysMatch[1], 10) : 7;
      expiresAt = startAt + days * 86400000;
    }
    return { startAt, expiresAt };
  };

  window.isOrderExpired = function (record, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const { expiresAt } = window.resolveOrderTimestamps(record);
    if (typeof expiresAt === 'number' && !isNaN(expiresAt)) {
      return now >= expiresAt;
    }
    return String((record && record.status) || '').toLowerCase() === 'expired';
  };

  /* ================= LIVE AGE STATUS SYNC ================= */
  window.syncCurrentUserAgeStatus = function () {
    const dobStr = sessionStorage.getItem('loggedInDOB') || '';
    let age = parseInt(sessionStorage.getItem('verifiedAge') || '18', 10);

    if (dobStr) {
      const dob = new Date(dobStr);
      if (!isNaN(dob.getTime())) {
        const today = new Date();
        let computed = today.getFullYear() - dob.getFullYear();
        const mDiff = today.getMonth() - dob.getMonth();
        if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) {
          computed -= 1;
        }
        if (computed >= 0 && computed <= 120) {
          age = computed;
          sessionStorage.setItem('verifiedAge', String(age));
          sessionStorage.setItem('ageGroup', age < 18 ? 'MINOR' : 'ADULT');
        }
      }
    }

    if (isNaN(age)) age = 18;
    const isMinor = age < 18;
    return {
      age: age,
      ageGroup: isMinor ? 'MINOR' : 'ADULT',
      isMinor: isMinor
    };
  };

  /* ================= 3-DAY PENDING DELETION PROCESSOR ================= */
  window.processExpiredPendingDeletions = async function () {
    const now = Date.now();
    const expiredMap = new Map();

    const isExpiredPending = (u) => {
      if (!u || !u.pendingDeletion || !u.deletionScheduledAt) return false;
      const schedMs = new Date(u.deletionScheduledAt).getTime();
      return !isNaN(schedMs) && now >= schedMs;
    };

    const recordKey = (u) =>
      String(u.customerId || u.userId || u.username || '').trim().toUpperCase();

    ['haraya_registered_users', 'haraya_user_profiles'].forEach((key) => {
      try {
        const list = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(list)) return;
        let changed = false;
        const remaining = [];
        list.forEach((u) => {
          if (isExpiredPending(u)) {
            changed = true;
            const k = recordKey(u);
            expiredMap.set(k, Object.assign({}, expiredMap.get(k) || {}, u));
          } else {
            remaining.push(u);
          }
        });
        if (changed) localStorage.setItem(key, JSON.stringify(remaining));
      } catch (e) {}
    });

    if (typeof window.getRegisteredUsers === 'function' && typeof window.saveRegisteredUsers === 'function') {
      try {
        const store = window.getRegisteredUsers();
        if (Array.isArray(store)) {
          let changed = false;
          const remaining = [];
          store.forEach((u) => {
            if (isExpiredPending(u)) {
              changed = true;
              const k = recordKey(u);
              expiredMap.set(k, Object.assign({}, expiredMap.get(k) || {}, u));
            } else {
              remaining.push(u);
            }
          });
          if (changed) await window.saveRegisteredUsers(remaining);
        }
      } catch (e) {}
    }

    if (expiredMap.size > 0) {
      try {
        const archived = JSON.parse(localStorage.getItem('haraya_deleted_accounts') || '[]');
        const safeList = Array.isArray(archived) ? archived : [];
        expiredMap.forEach((u) => {
          const alreadyArchived = safeList.some(
            (a) =>
              a &&
              u.customerId &&
              String(a.customerId || '').toUpperCase() === String(u.customerId || '').toUpperCase()
          );
          if (!alreadyArchived) {
            safeList.push(
              Object.assign({}, u, {
                pendingDeletion: false,
                isActivated: false,
                accountStatus: 'NOT_ACTIVATED',
                deletedAt: u.deletionScheduledAt || new Date(now).toISOString(),
                deactivatedAt: u.deletionScheduledAt || new Date(now).toISOString(),
                deletedByCustomer: true
              })
            );
          }
        });
        localStorage.setItem('haraya_deleted_accounts', JSON.stringify(safeList));
      } catch (e) {}
    }
  };
})();
