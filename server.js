// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;

// ================= DATABASE PATH & CLOUD PERSISTENCE SETUP =================
const DEFAULT_DB = {
  users: [],
  books: [],
  orders: [],
  submissions: [],
  categories: [],
  authors: [],
  authorProfiles: {},
  payoutBatches: {},
  incidents: [],
  reviews: {},
  notifications: [],
  wishlists: {},
  lastResetAt: 0,
  wipedNonCatalogAt: 0
};

const STORE_KEYS = Object.keys(DEFAULT_DB).filter((k) => k !== 'books');

function resolveDbFilePath() {
  const configuredDir =
    process.env.HARAYA_DATA_DIR ||
    process.env.DATA_DIR ||
    (fs.existsSync('/var/data') ? '/var/data' : '');

  if (configuredDir) {
    try {
      fs.mkdirSync(configuredDir, { recursive: true });
      const persistentFile = path.join(configuredDir, 'database.json');
      const repoSeedFile = path.join(__dirname, 'database.json');
      if (!fs.existsSync(persistentFile) && fs.existsSync(repoSeedFile)) {
        fs.copyFileSync(repoSeedFile, persistentFile);
      }
      return persistentFile;
    } catch (err) {
      console.error('Failed to initialize persistent data directory, falling back to local file:', err.message);
    }
  }
  return path.join(__dirname, 'database.json');
}

const DB_FILE = resolveDbFilePath();
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const MONGODB_DB_NAME = (process.env.MONGODB_DB_NAME || 'haraya_aklatan').trim();

let mongoClient = null;
let mongoCollection = null;
let mongoBooksCollection = null;
let dbCache = null;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Serve the website files directly from Express (so frontend + API share the same origin)
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.redirect('/main/index.html');
});

// ================= NETWORK & REAL-TIME HELPERS =================
function getLocalIPv4() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

app.get('/api/network-info', (req, res) => {
  res.status(200).json({
    lanIp: getLocalIPv4(),
    port: PORT
  });
});

app.get('/api/server-time', (req, res) => {
  const now = Date.now();
  res.status(200).json({
    now,
    iso: new Date(now).toISOString()
  });
});

// ================= BOOK LIGHTWEIGHT, CONTINUOUS ID & DEDUPLICATION HELPERS =================
function parseBookIdNumberServer(book, fallbackIdx = 0) {
  const rawId = String((book && book.bookId) || '');
  const m = rawId.match(/(\d+)/);
  if (m) {
    const num = parseInt(m[1], 10);
    if (!isNaN(num) && num > 0) return num;
  }
  const idField = parseInt(String((book && book.id) || ''), 10);
  if (!isNaN(idField) && idField > 0) return idField;
  return fallbackIdx + 1;
}

function normalizeBookIdServer(book, fallbackIdx = 0) {
  const num = parseBookIdNumberServer(book, fallbackIdx);
  return {
    id: num,
    bookId: `BK-${String(num).padStart(3, '0')}`
  };
}

function canonicalizeOrderBookIdServer(rawBookId) {
  const str = String(rawBookId || '').trim().toUpperCase();
  if (!str) return '';
  const m = str.match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) return `BK-${String(n).padStart(3, '0')}`;
  }
  return str;
}

function normalizeAuthorsServer(book) {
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

function compactBookForStorage(book, prevBook = null, fallbackIdx = 0) {
  const { id, bookId } = normalizeBookIdServer(book, fallbackIdx);
  const authorFields = normalizeAuthorsServer(Object.assign({}, prevBook || {}, book));
  const merged = Object.assign({}, prevBook || {}, book, authorFields, { id, bookId });

  const hasChapters = Array.isArray(merged.chapters) && merged.chapters.length > 0;
  if (hasChapters) {
    merged.chapterCount = merged.chapters.length;
    merged.hasTxtContent = true;
    delete merged.txtContent;
    delete merged.fullText;
    delete merged.manuscriptText;
  } else {
    const rawTxt = String(merged.txtContent || merged.fullText || merged.manuscriptText || '');
    if (rawTxt.trim()) {
      merged.txtContent = rawTxt;
      merged.hasTxtContent = true;
      delete merged.fullText;
      delete merged.manuscriptText;
      merged.chapterCount = Number(merged.chapterCount) || 0;
    }
  }

  delete merged._id;
  return merged;
}

function stripBookHeavyText(book) {
  if (!book || typeof book !== 'object') return book;
  const copy = { ...book };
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
}

function deduplicateBooksServer(booksList, existingBooks = []) {
  const existingMap = new Map();
  (Array.isArray(existingBooks) ? existingBooks : []).forEach((b, idx) => {
    if (!b || typeof b !== 'object') return;
    const { bookId } = normalizeBookIdServer(b, idx);
    existingMap.set(bookId, b);
  });

  const sorted = (Array.isArray(booksList) ? booksList : [])
    .filter((b) => b && typeof b === 'object')
    .sort((a, b) => parseBookIdNumberServer(a) - parseBookIdNumberServer(b));

  return sorted.map((b, idx) => {
    const nextNum = idx + 1;
    const nextBookId = `BK-${String(nextNum).padStart(3, '0')}`;
    const prev = existingMap.get(nextBookId) || null;
    const incomingHasText =
      (Array.isArray(b.chapters) && b.chapters.length > 0) ||
      Boolean(b.txtContent || b.fullText || b.manuscriptText);

    const compacted = compactBookForStorage({ ...b, id: nextNum, bookId: nextBookId }, prev, idx);
    if (!incomingHasText && prev) {
      if (Array.isArray(prev.chapters) && prev.chapters.length > 0) {
        compacted.chapters = prev.chapters;
        compacted.chapterCount = prev.chapters.length;
        compacted.hasTxtContent = true;
      } else if (prev.txtContent) {
        compacted.txtContent = prev.txtContent;
        compacted.hasTxtContent = true;
      }
    }
    return compacted;
  });
}

// ================= DATABASE HELPERS =================
function normalizeDbShape(parsed) {
  const safeObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  return {
    ...DEFAULT_DB,
    ...safeObj,
    users: Array.isArray(safeObj.users) ? safeObj.users : [],
    books: Array.isArray(safeObj.books) ? safeObj.books : [],
    orders: Array.isArray(safeObj.orders) ? safeObj.orders : [],
    submissions: Array.isArray(safeObj.submissions) ? safeObj.submissions : [],
    categories: Array.isArray(safeObj.categories) ? safeObj.categories : [],
    authors: Array.isArray(safeObj.authors) ? safeObj.authors : [],
    authorProfiles:
      safeObj.authorProfiles &&
      typeof safeObj.authorProfiles === 'object' &&
      !Array.isArray(safeObj.authorProfiles)
        ? safeObj.authorProfiles
        : {},
    payoutBatches:
      safeObj.payoutBatches &&
      typeof safeObj.payoutBatches === 'object' &&
      !Array.isArray(safeObj.payoutBatches)
        ? safeObj.payoutBatches
        : {},
    incidents: Array.isArray(safeObj.incidents) ? safeObj.incidents : [],
    reviews:
      safeObj.reviews && typeof safeObj.reviews === 'object' && !Array.isArray(safeObj.reviews)
        ? safeObj.reviews
        : {},
    notifications: Array.isArray(safeObj.notifications) ? safeObj.notifications : [],
    wishlists:
      safeObj.wishlists && typeof safeObj.wishlists === 'object' && !Array.isArray(safeObj.wishlists)
        ? safeObj.wishlists
        : {},
    lastResetAt: Number(safeObj.lastResetAt) || 0,
    wipedNonCatalogAt: Number(safeObj.wipedNonCatalogAt) || 0
  };
}

function readLocalFileDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return normalizeDbShape(DEFAULT_DB);
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    if (!raw || !raw.trim()) {
      return normalizeDbShape(DEFAULT_DB);
    }
    return normalizeDbShape(JSON.parse(raw));
  } catch (err) {
    console.error('Error reading local database.json:', err.message);
    return normalizeDbShape(DEFAULT_DB);
  }
}

function writeLocalFileDB(normalized) {
  try {
    const dir = path.dirname(DB_FILE);
    fs.mkdirSync(dir, { recursive: true });
    const tempFile = `${DB_FILE}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(normalized, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
    return true;
  } catch (err) {
    console.error('Error writing local database.json:', err.message);
    return false;
  }
}

async function syncBooksToMongoCollection(booksArray) {
  if (!mongoBooksCollection) return true;
  try {
    const cleanBooks = Array.isArray(booksArray) ? booksArray : [];
    const currentIds = cleanBooks.map((b) => b.bookId);

    if (cleanBooks.length > 0) {
      const ops = cleanBooks.map((b) => ({
        replaceOne: {
          filter: { _id: b.bookId },
          replacement: { ...b, _id: b.bookId, updatedAt: Date.now() },
          upsert: true
        }
      }));
      await mongoBooksCollection.bulkWrite(ops, { ordered: false });
    }

    if (currentIds.length === 0) {
      await mongoBooksCollection.deleteMany({});
    } else {
      await mongoBooksCollection.deleteMany({ _id: { $nin: currentIds } });
    }
    return true;
  } catch (err) {
    console.error('Error syncing haraya_books collection:', err.message);
    return false;
  }
}

async function initDatabase() {
  const localSeed = readLocalFileDB();
  if (!MONGODB_URI) {
    dbCache = localSeed;
    console.log('MONGODB_URI not set — using local file storage:', DB_FILE);
    return;
  }

  try {
    mongoClient = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000
    });
    await mongoClient.connect();
    const database = mongoClient.db(MONGODB_DB_NAME);
    mongoCollection = database.collection('haraya_store');
    mongoBooksCollection = database.collection('haraya_books');

    const docs = await mongoCollection
      .find({ _id: { $in: [...STORE_KEYS, 'books'] } })
      .toArray();
    const bookDocs = await mongoBooksCollection.find({}).toArray();

    if (docs.length === 0 && bookDocs.length === 0) {
      dbCache = localSeed;
      await writeDB(dbCache);
      console.log('Connected to MongoDB Atlas and seeded initial database.');
    } else {
      const assembled = {};
      let legacyBooks = [];
      docs.forEach((doc) => {
        if (doc._id === 'books' && Array.isArray(doc.value)) {
          legacyBooks = doc.value;
        } else {
          assembled[doc._id] = doc.value;
        }
      });

      if (bookDocs.length > 0) {
        assembled.books = bookDocs
          .map((d) => {
            const copy = { ...d };
            delete copy._id;
            return copy;
          })
          .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
      } else if (legacyBooks.length > 0) {
        assembled.books = deduplicateBooksServer(legacyBooks);
        await syncBooksToMongoCollection(assembled.books);
        console.log(`Auto-migrated ${assembled.books.length} books to haraya_books collection.`);
      } else {
        assembled.books = [];
      }

      dbCache = normalizeDbShape(assembled);
      dbCache.orders = mergeOrdersServerSafe(dbCache.orders, []);
      dbCache.users = mergeUsersListSafe(dbCache.users, []);
      console.log(
        `Connected to MongoDB Atlas (${dbCache.books.length} books, ${dbCache.orders.length} orders, ${dbCache.users.length} users).`
      );
    }
  } catch (err) {
    console.error('MongoDB Atlas connection failed, falling back to local file:', err.message);
    mongoCollection = null;
    mongoBooksCollection = null;
    dbCache = localSeed;
  }
}

function readDB() {
  if (!dbCache) {
    dbCache = readLocalFileDB();
  }
  return normalizeDbShape(JSON.parse(JSON.stringify(dbCache)));
}

async function writeDB(data, options = {}) {
  const normalized = normalizeDbShape(data);
  dbCache = JSON.parse(JSON.stringify(normalized));
  writeLocalFileDB(normalized);

  let ok = true;
  if (mongoCollection) {
    try {
      const ops = STORE_KEYS.map((key) => ({
        replaceOne: {
          filter: { _id: key },
          replacement: { _id: key, value: normalized[key], updatedAt: Date.now() },
          upsert: true
        }
      }));
      await mongoCollection.bulkWrite(ops, { ordered: false });
    } catch (err) {
      console.error('Error writing haraya_store to MongoDB Atlas:', err.message);
      ok = false;
    }
  }

  if (mongoBooksCollection && !options.skipBooksCollection) {
    const booksOk = await syncBooksToMongoCollection(normalized.books);
    if (!booksOk) ok = false;
  }
  return ok;
}

// ================= USER & ORDER MERGE HELPERS =================
function normalizeUsername(val) {
  return String(val || '')
    .replace(/^@+/, '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeCustomerId(val) {
  return String(val || '').trim().toUpperCase();
}

function calculateAgeFromDobServer(dobStr) {
  const raw = String(dobStr || '').trim();
  if (!raw || /^verified\s*dob$/i.test(raw) || /^n\/a$/i.test(raw)) return '';
  const dt = new Date(raw);
  if (isNaN(dt.getTime())) return '';
  const today = new Date();
  if (dt > today) return '';
  let age = today.getFullYear() - dt.getFullYear();
  if (
    today.getMonth() < dt.getMonth() ||
    (today.getMonth() === dt.getMonth() && today.getDate() < dt.getDate())
  ) {
    age--;
  }
  return age >= 0 && age <= 120 ? String(age) : '';
}

function extractDobValue(userObj) {
  if (!userObj || typeof userObj !== 'object') return '';
  const candidates = [
    userObj.dob,
    userObj.birthDate,
    userObj.birthdate,
    userObj.birthday,
    userObj.dateOfBirth,
    userObj.bday
  ];
  for (const val of candidates) {
    const clean = String(val || '').trim();
    if (clean && !/^verified\s*dob$/i.test(clean) && !/^n\/a$/i.test(clean)) {
      return clean;
    }
  }
  return '';
}

function mergeUserFieldsSafe(existingUser = {}, incomingUser = {}) {
  const cleanIncoming = Object.fromEntries(
    Object.entries(incomingUser || {}).filter(
      ([k, v]) => k !== '_recordKey' && v !== undefined && v !== null && v !== ''
    )
  );
  const cleanExisting = Object.fromEntries(
    Object.entries(existingUser || {}).filter(([k]) => k !== '_recordKey')
  );

  const merged = {
    ...cleanExisting,
    ...cleanIncoming
  };

  const incDob = extractDobValue(incomingUser);
  const extDob = extractDobValue(existingUser);
  if (incDob) {
    merged.dob = incDob;
  } else if (extDob) {
    merged.dob = extDob;
  }

  const incAge = String((incomingUser && incomingUser.age) ?? '').trim();
  const extAge = String((existingUser && existingUser.age) ?? '').trim();
  if (incAge && !/^n\/a$/i.test(incAge)) {
    merged.age = incAge;
  } else if (extAge && !/^n\/a$/i.test(extAge)) {
    merged.age = extAge;
  } else if (merged.dob) {
    const computedAge = calculateAgeFromDobServer(merged.dob);
    if (computedAge) merged.age = computedAge;
  }

  if (!merged.password && existingUser && existingUser.password) {
    merged.password = existingUser.password;
  }
  if (!merged.guardianPin && existingUser && existingUser.guardianPin) {
    merged.guardianPin = existingUser.guardianPin;
  }

  if (existingUser.guardian || incomingUser.guardian) {
    const cleanIncGuard = Object.fromEntries(
      Object.entries(incomingUser.guardian || {}).filter(
        ([, v]) => v !== undefined && v !== null && v !== ''
      )
    );
    merged.guardian = {
      ...(existingUser.guardian || {}),
      ...cleanIncGuard
    };
  }

  if (existingUser.minor || incomingUser.minor) {
    const cleanIncMinor = Object.fromEntries(
      Object.entries(incomingUser.minor || {}).filter(
        ([, v]) => v !== undefined && v !== null && v !== ''
      )
    );
    merged.minor = {
      ...(existingUser.minor || {}),
      ...cleanIncMinor
    };
  }

  return merged;
}

function getManilaYearMonth(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(dateObj);
  const year = parts.find((p) => p.type === 'year')?.value || String(dateObj.getFullYear());
  const month =
    parts.find((p) => p.type === 'month')?.value || String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${year}${month}`;
}

function generateServerCustomerId(users, nowDate = new Date()) {
  const prefix = getManilaYearMonth(nowDate);
  let maxOrder = 0;
  (Array.isArray(users) ? users : []).forEach((u) => {
    if (!u) return;
    const digitsOnly = String(u.customerId || u.userId || '').replace(/\D/g, '');
    if (digitsOnly.startsWith(prefix) && digitsOnly.length >= 7 && digitsOnly.length <= 9) {
      const seqNum = parseInt(digitsOnly.slice(prefix.length), 10);
      if (!isNaN(seqNum) && seqNum > maxOrder) {
        maxOrder = seqNum;
      }
    }
  });
  return `${prefix}${String(maxOrder + 1).padStart(3, '0')}`;
}

function ensureCustomerId(user, index) {
  const existing = normalizeCustomerId(user && (user.customerId || user.userId));
  if (existing) return existing;
  const seq = String((index || 0) + 1).padStart(3, '0');
  return `CUST-${seq}`;
}

function findUserIndex(users, { customerId, previousUsername, username, normUsername }) {
  const targetId = normalizeCustomerId(customerId);
  const candidates = [previousUsername, username, normUsername]
    .map(normalizeUsername)
    .filter(Boolean);

  return users.findIndex((u) => {
    if (!u) return false;
    const uId = normalizeCustomerId(u.customerId || u.userId);
    const uNorm = normalizeUsername(u.username);
    if (targetId && uId && uId === targetId) return true;
    if (targetId && uNorm && uNorm === targetId.toLowerCase()) return true;
    if (uNorm && candidates.includes(uNorm)) return true;
    return false;
  });
}

function mergeUsersListSafe(existingUsers = [], incomingUsers = []) {
  const existing = Array.isArray(existingUsers) ? existingUsers : [];
  const incoming = Array.isArray(incomingUsers) ? incomingUsers : [];
  const result = [];

  existing.forEach((u, i) => {
    if (!u || typeof u !== 'object') return;
    const cid = ensureCustomerId(u, i);
    const matchIdx = findUserIndex(result, { customerId: cid, username: u.username });
    if (matchIdx > -1) {
      result[matchIdx] = { ...mergeUserFieldsSafe(result[matchIdx], u), customerId: cid, userId: cid };
    } else {
      result.push({ ...u, customerId: cid, userId: cid });
    }
  });

  incoming.forEach((u, i) => {
    if (!u || typeof u !== 'object') return;
    const matchIdx = findUserIndex(result, {
      customerId: u.customerId || u.userId,
      username: u.username
    });
    if (matchIdx > -1) {
      const merged = mergeUserFieldsSafe(result[matchIdx], u);
      const cid = ensureCustomerId(merged, matchIdx);
      result[matchIdx] = { ...merged, customerId: cid, userId: cid };
    } else {
      const merged = mergeUserFieldsSafe({}, u);
      const cid = ensureCustomerId(merged, result.length + i);
      result.push({ ...merged, customerId: cid, userId: cid });
    }
  });

  return result;
}

function mergeOrdersServerSafe(existingOrders = [], incomingOrders = []) {
  const map = new Map();
  const upsert = (o, idx) => {
    if (!o || typeof o !== 'object') return;
    const rawOid = String(o.orderId || o.id || '').trim().toUpperCase();
    const oid = rawOid || `ORD-${idx + 1}`;
    const canonBid = canonicalizeOrderBookIdServer(o.bookId);
    const key = `${oid}_${canonBid}`;
    const normalizedOrder = {
      ...o,
      orderId: rawOid || o.orderId || oid,
      ...(canonBid ? { bookId: canonBid } : {})
    };
    const prev = map.get(key);
    map.set(key, prev ? { ...prev, ...normalizedOrder } : normalizedOrder);
  };

  (Array.isArray(existingOrders) ? existingOrders : []).forEach(upsert);
  (Array.isArray(incomingOrders) ? incomingOrders : []).forEach(upsert);
  return Array.from(map.values());
}

function canonicalizeReviewBookKeyServer(rawKey) {
  const str = String(rawKey || '').trim().toUpperCase();
  if (!str) return 'BK-001';
  const m = str.match(/(\d+)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n) && n > 0) {
      return `BK-${String(n).padStart(3, '0')}`;
    }
  }
  return str;
}

function mergeReviewsServerSafe(existingMap = {}, incomingMap = {}) {
  const result = {};
  const eObj =
    existingMap && typeof existingMap === 'object' && !Array.isArray(existingMap)
      ? existingMap
      : {};
  const iObj =
    incomingMap && typeof incomingMap === 'object' && !Array.isArray(incomingMap)
      ? incomingMap
      : {};

  const byBookAndReview = new Map();

  const ingestMap = (sourceMap) => {
    Object.entries(sourceMap).forEach(([rawBookKey, list]) => {
      if (!Array.isArray(list)) return;
      const canonBookKey = canonicalizeReviewBookKeyServer(rawBookKey);
      if (!byBookAndReview.has(canonBookKey)) {
        byBookAndReview.set(canonBookKey, new Map());
      }
      const reviewMap = byBookAndReview.get(canonBookKey);
      list.forEach((rev, idx) => {
        if (!rev || typeof rev !== 'object') return;
        const id = String(rev.id || `${canonBookKey}-REV-${idx}`).trim();
        const normalizedRev = { ...rev, id, bookId: rev.bookId || canonBookKey };
        const prev = reviewMap.get(id);
        if (!prev) {
          reviewMap.set(id, normalizedRev);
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
        reviewMap.set(id, merged);
      });
    });
  };

  ingestMap(eObj);
  ingestMap(iObj);

  Array.from(byBookAndReview.keys())
    .sort()
    .forEach((bookKey) => {
      const reviewMap = byBookAndReview.get(bookKey);
      result[bookKey] = Array.from(reviewMap.values()).sort(
        (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
      );
    });

  return result;
}

// ================= FULL DATABASE ROUTE (CROSS-DEVICE SYNC & FORCE WIPE) =================
app.get('/api/database', (req, res) => {
  const db = readDB();
  const now = Date.now();
  const includeFull = req.query.full === '1';
  res.status(200).json({
    ...db,
    books: includeFull ? db.books : db.books.map(stripBookHeavyText),
    wipedNonCatalogAt: Number(db.wipedNonCatalogAt) || 0,
    serverTime: now,
    serverIso: new Date(now).toISOString()
  });
});

// Purge old seeded records (ODR-* orders, pre-202612 seeded accounts, seeded incidents/reviews/notifs)
// while keeping Books, Authors, and real live customer accounts & orders intact.
app.post('/api/purge-old-seeded', async (req, res) => {
  const wipedNonCatalogAt = Date.now();
  const db = readDB();

  const isRealOrder = (o) => {
    if (!o || typeof o !== 'object') return false;
    const oid = String(o.orderId || o.id || '').trim().toUpperCase();
    if (!oid || oid.startsWith('ODR-') || oid.startsWith('ORD-')) return false;
    return true;
  };

  const keptOrders = mergeOrdersServerSafe(db.orders.filter(isRealOrder), []);
  const activeCustomerIds = new Set(
    keptOrders.map((o) => normalizeCustomerId(o.customerId || o.userId)).filter(Boolean)
  );
  const activeUsernames = new Set(
    keptOrders.map((o) => normalizeUsername(o.username)).filter(Boolean)
  );

  const isRealUser = (u) => {
    if (!u || typeof u !== 'object') return false;
    const role = String(u.role || '').toLowerCase();
    const uname = normalizeUsername(u.username);
    const cid = normalizeCustomerId(u.customerId || u.userId);
    if (role === 'developer' || uname.startsWith('dev')) return true;
    if (u.isSeeded === true) return false;
    if (cid.startsWith('202612')) return true;
    if (activeCustomerIds.has(cid) || activeUsernames.has(uname)) return true;
    return false;
  };

  const keptUsers = mergeUsersListSafe(db.users.filter(isRealUser), []);
  const keptUserIds = new Set(keptUsers.map((u) => normalizeCustomerId(u.customerId || u.userId)));
  const keptUserNames = new Set(keptUsers.map((u) => normalizeUsername(u.username)));

  const keptIncidents = (db.incidents || []).filter((inc) => {
    if (!inc || inc.isSeeded === true) return false;
    const cid = normalizeCustomerId(inc.customerId);
    const uname = normalizeUsername(inc.username);
    return keptUserIds.has(cid) || keptUserNames.has(uname);
  });

  const keptNotifications = (db.notifications || []).filter((n) => {
    if (!n || n.isSeeded === true) return false;
    const cid = normalizeCustomerId(n.recipientCustomerId || n.customerId);
    const uname = normalizeUsername(n.recipientUsername || n.username);
    if (!cid && !uname) return false;
    return keptUserIds.has(cid) || keptUserNames.has(uname);
  });

  const cleanedReviews = {};
  Object.entries(db.reviews || {}).forEach(([bk, list]) => {
    if (!Array.isArray(list)) return;
    const realRevs = list.filter((r) => {
      if (!r || r.isSeeded === true) return false;
      const cid = normalizeCustomerId(r.customerId);
      const uname = normalizeUsername(r.username);
      return keptUserIds.has(cid) || keptUserNames.has(uname);
    });
    if (realRevs.length > 0) {
      cleanedReviews[canonicalizeReviewBookKeyServer(bk)] = realRevs;
    }
  });

  db.users = keptUsers;
  db.orders = keptOrders;
  db.incidents = keptIncidents;
  db.notifications = keptNotifications;
  db.reviews = cleanedReviews;
  db.wipedNonCatalogAt = wipedNonCatalogAt;
  paymentSessions.clear();

  const ok = await writeDB(db, { skipBooksCollection: true });
  if (!ok) {
    return res.status(500).json({ error: 'Failed to persist purged database.' });
  }

  res.status(200).json({
    success: true,
    wipedNonCatalogAt,
    usersCount: db.users.length,
    ordersCount: db.orders.length,
    incidentsCount: db.incidents.length,
    booksCount: db.books.length
  });
});

app.post('/api/wipe-non-catalog', async (req, res) => {
  const wipedNonCatalogAt = Date.now();
  const db = readDB();
  db.users = [];
  db.orders = [];
  db.submissions = [];
  db.categories = [];
  db.incidents = [];
  db.reviews = {};
  db.notifications = [];
  db.wishlists = {};
  db.payoutBatches = {};
  db.wipedNonCatalogAt = wipedNonCatalogAt;
  paymentSessions.clear();

  const ok = await writeDB(db, { skipBooksCollection: true });
  if (!ok) {
    return res.status(500).json({ error: 'Failed to persist non-catalog wipe to storage.' });
  }
  res.status(200).json({
    success: true,
    wipedNonCatalogAt,
    booksCount: Array.isArray(db.books) ? db.books.length : 0,
    authorsCount: Array.isArray(db.authors) ? db.authors.length : 0
  });
});

app.post('/api/reset-all', async (req, res) => {
  const resetAt = Date.now();
  const freshDb = {
    users: [],
    books: [],
    orders: [],
    submissions: [],
    categories: [],
    authors: [],
    authorProfiles: {},
    payoutBatches: {},
    incidents: [],
    reviews: {},
    notifications: [],
    wishlists: {},
    lastResetAt: resetAt,
    wipedNonCatalogAt: resetAt
  };
  paymentSessions.clear();
  await writeDB(freshDb);
  res.status(200).json({ success: true, wiped: true, resetAt, db: freshDb });
});

// ================= AUTH & USERS ROUTES =================
app.get('/api/users', (req, res) => {
  const db = readDB();
  res.status(200).json(db.users || []);
});

app.post('/api/signup', async (req, res) => {
  const payload = { ...(req.body || {}) };
  if (!payload.username && !payload.customerId && !payload.userId) {
    return res.status(400).json({ error: 'Username or Customer ID is required.' });
  }

  const db = readDB();
  const users = Array.isArray(db.users) ? db.users : [];
  const serverNow = new Date();
  const serverIso = serverNow.toISOString();

  const idx = findUserIndex(users, {
    customerId: payload.customerId || payload.userId,
    username: payload.username
  });

  let savedUser;
  if (idx > -1) {
    const originalSignup = users[idx].signupDate || users[idx].createdAt || serverIso;
    const resolvedCid = ensureCustomerId({ ...users[idx], ...payload }, idx);
    savedUser = {
      ...mergeUserFieldsSafe(users[idx], payload),
      customerId: resolvedCid,
      userId: resolvedCid,
      signupDate: originalSignup,
      createdAt: originalSignup
    };
    users[idx] = savedUser;
  } else {
    const resolvedCid = generateServerCustomerId(users, serverNow);
    savedUser = {
      ...mergeUserFieldsSafe({}, payload),
      customerId: resolvedCid,
      userId: resolvedCid,
      signupDate: serverIso,
      createdAt: serverIso
    };
    users.push(savedUser);
  }

  db.users = users;
  await writeDB(db, { skipBooksCollection: true });

  res.status(200).json({
    success: true,
    user: savedUser,
    serverTime: serverNow.getTime(),
    serverIso
  });
});

app.post('/api/login', async (req, res) => {
  const { customerId, userId, username, password } = req.body || {};
  const rawIdentifier = String(customerId || userId || username || '').trim();
  const inputId = normalizeCustomerId(rawIdentifier);
  const inputUserNorm = normalizeUsername(rawIdentifier);

  if (!rawIdentifier || !password) {
    return res
      .status(400)
      .json({ error: 'Customer ID (or username) and password are required.' });
  }

  const db = readDB();
  const users = Array.isArray(db.users) ? db.users : [];
  let matchedIndex = -1;

  const user = users.find((u, i) => {
    if (!u) return false;
    const uId = normalizeCustomerId(u.customerId || u.userId);
    const uUserRaw = String(u.username || '').trim().toUpperCase();
    const uUserNorm = normalizeUsername(u.username);
    const matchesIdentifier =
      (inputId && uId && uId === inputId) ||
      (inputId && uUserRaw && uUserRaw === inputId) ||
      (inputUserNorm && uUserNorm && uUserNorm === inputUserNorm);
    if (matchesIdentifier && u.password === password) {
      matchedIndex = i;
      return true;
    }
    return false;
  });

  if (!user) {
    return res.status(401).json({ error: 'Invalid Customer ID or password.' });
  }

  const statusText = String(user.accountStatus || user.status || '').toLowerCase();
  if (user.isDeactivated || statusText === 'deactivated' || statusText === 'deleted') {
    return res.status(403).json({
      error: 'This account has been deactivated and can no longer be accessed.'
    });
  }

  if (!user.customerId && matchedIndex > -1) {
    users[matchedIndex] = { ...user, customerId: ensureCustomerId(user, matchedIndex) };
  }

  db.users = users;
  await writeDB(db, { skipBooksCollection: true });

  res.status(200).json({
    success: true,
    user: matchedIndex > -1 ? users[matchedIndex] : user
  });
});

app.post('/api/users', async (req, res) => {
  const db = readDB();

  if (Array.isArray(req.body)) {
    db.users =
      req.body.length === 0 ? db.users : mergeUsersListSafe(db.users, req.body);
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: db.users.length });
  }

  const payload = { ...(req.body || {}) };
  if (payload.forceWipe === true) {
    const wipedAt = Date.now();
    db.users = [];
    db.wishlists = {};
    db.wipedNonCatalogAt = wipedAt;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: 0, wipedNonCatalogAt: wipedAt });
  }

  const idx = findUserIndex(db.users, {
    customerId: payload.customerId || payload.userId,
    username: payload.username
  });
  const cid = ensureCustomerId(payload, idx > -1 ? idx : db.users.length);
  payload.customerId = cid;
  payload.userId = cid;

  if (idx > -1) {
    db.users[idx] = mergeUserFieldsSafe(db.users[idx], payload);
  } else {
    db.users.push(mergeUserFieldsSafe({}, payload));
  }

  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({
    success: true,
    user: idx > -1 ? db.users[idx] : db.users[db.users.length - 1]
  });
});

async function handleUserUpdate(req, res) {
  const body = req.body || {};
  const db = readDB();
  const users = Array.isArray(db.users) ? db.users : [];
  const idx = findUserIndex(users, body);

  if (idx === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const updated = {
    ...users[idx],
    customerId: ensureCustomerId(users[idx], idx)
  };
  if (body.username) updated.username = String(body.username).replace(/^@+/, '').trim();
  if (body.password) updated.password = body.password;
  if (body.photo) updated.photo = body.photo;
  if (body.dob) updated.dob = body.dob;
  if (body.age) updated.age = body.age;
  if (body.gender) updated.gender = body.gender;
  if (body.guardianPin !== undefined) updated.guardianPin = body.guardianPin;
  if (body.accountStatus !== undefined) updated.accountStatus = body.accountStatus;
  if (body.pendingDeletion !== undefined) updated.pendingDeletion = body.pendingDeletion;
  if (body.deletionRequestedAt !== undefined) updated.deletionRequestedAt = body.deletionRequestedAt;
  if (body.deletionScheduledAt !== undefined) updated.deletionScheduledAt = body.deletionScheduledAt;

  users[idx] = updated;
  db.users = users;
  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({ success: true, user: updated });
}

app.put('/api/users', handleUserUpdate);
app.patch('/api/users', handleUserUpdate);

// ================= WISHLIST ROUTES =================
app.get('/api/wishlist/:customerId', (req, res) => {
  const db = readDB();
  const cid = normalizeCustomerId(req.params.customerId);
  const list = Array.isArray(db.wishlists[cid]) ? db.wishlists[cid].map(String) : [];
  res.status(200).json({ wishlist: list });
});

app.post('/api/wishlist/toggle', async (req, res) => {
  const { customerId, userId, bookId } = req.body || {};
  const cid = normalizeCustomerId(customerId || userId);
  const bid = String(bookId || '').trim();
  if (!cid || !bid) {
    return res.status(400).json({ error: 'customerId and bookId are required.' });
  }

  const db = readDB();
  if (!db.wishlists || typeof db.wishlists !== 'object') db.wishlists = {};
  if (!Array.isArray(db.wishlists[cid])) db.wishlists[cid] = [];

  const list = db.wishlists[cid].map(String);
  const idx = list.indexOf(bid);
  let added = false;
  if (idx > -1) {
    list.splice(idx, 1);
    added = false;
  } else {
    list.push(bid);
    added = true;
  }

  db.wishlists[cid] = list;
  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({ success: true, added, wishlist: list });
});

// ================= ORDERS ROUTES =================
app.get('/api/orders', (req, res) => {
  const db = readDB();
  res.status(200).json(db.orders || []);
});

app.post('/api/orders', async (req, res) => {
  const db = readDB();

  if (Array.isArray(req.body)) {
    db.orders =
      req.body.length === 0 ? db.orders : mergeOrdersServerSafe(db.orders, req.body);
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: db.orders.length });
  }

  const order = req.body;
  if (!order || typeof order !== 'object') {
    return res.status(400).json({ error: 'Invalid order payload.' });
  }

  if (order.forceWipe === true) {
    const wipedAt = Date.now();
    db.orders = [];
    db.wipedNonCatalogAt = wipedAt;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: 0, wipedNonCatalogAt: wipedAt });
  }

  db.orders = mergeOrdersServerSafe(db.orders, [order]);

  const cid = normalizeCustomerId(order.customerId || order.userId);
  if (cid && db.wishlists && Array.isArray(db.wishlists[cid])) {
    const rentedIds = new Set();
    if (order.bookId) rentedIds.add(String(order.bookId));
    if (Array.isArray(order.items)) {
      order.items.forEach((item) => {
        if (item && (item.bookId || item.id)) {
          rentedIds.add(String(item.bookId || item.id));
        }
      });
    }
    if (rentedIds.size > 0) {
      db.wishlists[cid] = db.wishlists[cid].filter((id) => !rentedIds.has(String(id)));
    }
  }

  await writeDB(db, { skipBooksCollection: true });
  res.status(201).json({ success: true, order });
});

// ================= CATALOG / BOOKS & SUBMISSIONS ROUTES =================
app.get('/api/books', (req, res) => {
  const db = readDB();
  const includeFull = req.query.full === '1';
  const list = Array.isArray(db.books) ? db.books : [];
  res.status(200).json(includeFull ? list : list.map(stripBookHeavyText));
});

app.get('/api/books/:bookId/chapters', (req, res) => {
  const db = readDB();
  const { bookId } = normalizeBookIdServer({ bookId: req.params.bookId });
  const targetRaw = String(req.params.bookId || '').trim().toUpperCase();
  const book = (db.books || []).find((b, idx) => {
    const norm = normalizeBookIdServer(b, idx).bookId;
    return (
      norm === bookId ||
      String(b.bookId || '').toUpperCase() === targetRaw ||
      String(b.id || '').toUpperCase() === targetRaw
    );
  });

  if (!book) {
    return res.status(404).json({ error: 'Book not found.' });
  }

  res.status(200).json({
    bookId: book.bookId,
    title: book.title || '',
    bookFileName: book.bookFileName || '',
    chapters: Array.isArray(book.chapters) ? book.chapters : [],
    txtContent: book.txtContent || ''
  });
});

app.post('/api/books/upsert', async (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return res.status(400).json({ error: 'Invalid book payload.' });
  }

  const db = readDB();
  const existingBooks = Array.isArray(db.books) ? db.books : [];
  const { bookId } = normalizeBookIdServer(incoming, existingBooks.length);
  const existingIdx = existingBooks.findIndex(
    (b, idx) => normalizeBookIdServer(b, idx).bookId === bookId
  );
  const prevBook = existingIdx > -1 ? existingBooks[existingIdx] : null;
  const incomingHasText =
    (Array.isArray(incoming.chapters) && incoming.chapters.length > 0) ||
    Boolean(incoming.txtContent || incoming.fullText || incoming.manuscriptText);

  const savedBook = compactBookForStorage(
    incoming,
    prevBook,
    existingIdx > -1 ? existingIdx : existingBooks.length
  );

  if (!incomingHasText && prevBook) {
    if (Array.isArray(prevBook.chapters) && prevBook.chapters.length > 0) {
      savedBook.chapters = prevBook.chapters;
      savedBook.chapterCount = prevBook.chapters.length;
      savedBook.hasTxtContent = true;
    } else if (prevBook.txtContent) {
      savedBook.txtContent = prevBook.txtContent;
      savedBook.hasTxtContent = true;
    }
  }

  if (existingIdx > -1) {
    existingBooks[existingIdx] = savedBook;
  } else {
    existingBooks.push(savedBook);
  }

  db.books = deduplicateBooksServer(existingBooks, existingBooks);
  const syncedBook =
    db.books.find((b) => b.title === savedBook.title && b.author === savedBook.author) ||
    savedBook;

  dbCache = JSON.parse(JSON.stringify(db));
  writeLocalFileDB(db);
  const mongoOk = await syncBooksToMongoCollection(db.books);
  if (!mongoOk) {
    return res.status(500).json({ error: 'Failed to persist book to MongoDB.' });
  }

  res.status(200).json({
    success: true,
    book: stripBookHeavyText(syncedBook),
    count: db.books.length
  });
});

app.post('/api/books', async (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.books = req.body.length === 0 ? [] : deduplicateBooksServer(req.body, db.books);
  } else if (req.body && typeof req.body === 'object') {
    if (req.body.forceWipe === true) {
      db.books = [];
    } else {
      db.books = deduplicateBooksServer([...(db.books || []), req.body], db.books);
    }
  }

  const ok = await writeDB(db);
  if (!ok) {
    return res.status(500).json({ error: 'Failed to save books to MongoDB.' });
  }
  res.status(200).json({ success: true, count: db.books.length });
});

app.get('/api/catalog', (req, res) => {
  const db = readDB();
  res.status(200).json({
    ...db,
    books: db.books.map(stripBookHeavyText)
  });
});

app.post('/api/catalog', async (req, res) => {
  const db = readDB();
  const incoming = req.body && typeof req.body === 'object' ? req.body : {};
  const isWipe = incoming.forceWipe === true;

  const merged = {
    ...db,
    ...incoming,
    users: Array.isArray(incoming.users)
      ? incoming.users.length === 0 && isWipe
        ? []
        : mergeUsersListSafe(db.users, incoming.users)
      : db.users,
    books: Array.isArray(incoming.books)
      ? incoming.books.length === 0 && isWipe
        ? []
        : deduplicateBooksServer(incoming.books, db.books)
      : db.books,
    orders: Array.isArray(incoming.orders)
      ? incoming.orders.length === 0 && isWipe
        ? []
        : mergeOrdersServerSafe(db.orders, incoming.orders)
      : db.orders,
    submissions: Array.isArray(incoming.submissions) ? incoming.submissions : db.submissions,
    categories: Array.isArray(incoming.categories) ? incoming.categories : db.categories,
    authors: Array.isArray(incoming.authors) ? incoming.authors : db.authors,
    authorProfiles:
      incoming.authorProfiles &&
      typeof incoming.authorProfiles === 'object' &&
      !Array.isArray(incoming.authorProfiles)
        ? { ...(db.authorProfiles || {}), ...incoming.authorProfiles }
        : db.authorProfiles,
    payoutBatches:
      incoming.payoutBatches &&
      typeof incoming.payoutBatches === 'object' &&
      !Array.isArray(incoming.payoutBatches)
        ? isWipe && Object.keys(incoming.payoutBatches).length === 0
          ? {}
          : { ...(db.payoutBatches || {}), ...incoming.payoutBatches }
        : db.payoutBatches,
    incidents: Array.isArray(incoming.incidents) ? incoming.incidents : db.incidents,
    reviews:
      incoming.reviews && typeof incoming.reviews === 'object' && !Array.isArray(incoming.reviews)
        ? isWipe && Object.keys(incoming.reviews).length === 0
          ? {}
          : mergeReviewsServerSafe(db.reviews, incoming.reviews)
        : mergeReviewsServerSafe(db.reviews, {}),
    notifications: Array.isArray(incoming.notifications)
      ? incoming.notifications
      : db.notifications,
    wishlists:
      incoming.wishlists && typeof incoming.wishlists === 'object'
        ? incoming.wishlists
        : db.wishlists,
    lastResetAt: Number(incoming.lastResetAt) || db.lastResetAt || 0,
    wipedNonCatalogAt:
      Number(incoming.wipedNonCatalogAt) || (isWipe ? Date.now() : db.wipedNonCatalogAt || 0)
  };

  await writeDB(merged, { skipBooksCollection: !Array.isArray(incoming.books) });
  res.status(200).json({ success: true, wipedNonCatalogAt: merged.wipedNonCatalogAt });
});

app.get('/api/submissions', (req, res) => {
  const db = readDB();
  res.status(200).json(db.submissions || []);
});

app.post('/api/submissions', async (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.submissions = req.body;
  } else if (req.body && typeof req.body === 'object') {
    if (req.body.forceWipe === true) {
      const wipedAt = Date.now();
      db.submissions = [];
      db.wipedNonCatalogAt = wipedAt;
      await writeDB(db, { skipBooksCollection: true });
      return res.status(200).json({ success: true, count: 0, wipedNonCatalogAt: wipedAt });
    }
    db.submissions = Array.isArray(db.submissions)
      ? [...db.submissions, req.body]
      : [req.body];
  }
  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({ success: true, count: db.submissions.length });
});

// ================= NOTIFICATIONS ROUTES =================
app.get('/api/notifications', (req, res) => {
  const db = readDB();
  res.status(200).json(Array.isArray(db.notifications) ? db.notifications : []);
});

app.post('/api/notifications', async (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.notifications = req.body;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: db.notifications.length });
  }

  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  if (payload.forceWipe === true) {
    const wipedAt = Date.now();
    db.notifications = [];
    db.wipedNonCatalogAt = wipedAt;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: 0, wipedNonCatalogAt: wipedAt });
  }

  const list = Array.isArray(db.notifications) ? db.notifications : [];
  list.push(payload);
  db.notifications = list;
  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({
    success: true,
    count: db.notifications.length,
    notification: payload
  });
});

// ================= INCIDENTS & REVIEWS ROUTES =================
app.get('/api/incidents', (req, res) => {
  const db = readDB();
  res.status(200).json(Array.isArray(db.incidents) ? db.incidents : []);
});

app.post('/api/incidents', async (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.incidents = req.body;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: db.incidents.length });
  }

  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  if (payload.forceWipe === true) {
    const wipedAt = Date.now();
    db.incidents = [];
    db.wipedNonCatalogAt = wipedAt;
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true, count: 0, wipedNonCatalogAt: wipedAt });
  }

  const list = Array.isArray(db.incidents) ? db.incidents : [];
  const idx = payload.reportId
    ? list.findIndex((r) => r && String(r.reportId) === String(payload.reportId))
    : -1;
  if (idx > -1) {
    list[idx] = { ...list[idx], ...payload };
  } else {
    list.unshift(payload);
  }
  db.incidents = list;
  await writeDB(db, { skipBooksCollection: true });
  res.status(200).json({ success: true, count: db.incidents.length, incident: payload });
});

app.get('/api/reviews', (req, res) => {
  const db = readDB();
  const normalized = mergeReviewsServerSafe(db.reviews, {});
  res.status(200).json(normalized);
});

app.post('/api/reviews', async (req, res) => {
  const db = readDB();
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (req.body.forceWipe === true) {
      const wipedAt = Date.now();
      db.reviews = {};
      db.wipedNonCatalogAt = wipedAt;
      await writeDB(db, { skipBooksCollection: true });
      return res.status(200).json({ success: true, wiped: true, wipedNonCatalogAt: wipedAt });
    }
    if (
      req.body.reviews &&
      typeof req.body.reviews === 'object' &&
      !Array.isArray(req.body.reviews)
    ) {
      db.reviews = mergeReviewsServerSafe(db.reviews, req.body.reviews);
      await writeDB(db, { skipBooksCollection: true });
      return res.status(200).json({ success: true });
    }
    db.reviews = mergeReviewsServerSafe(db.reviews, req.body);
    await writeDB(db, { skipBooksCollection: true });
    return res.status(200).json({ success: true });
  }
  res.status(400).json({ error: 'Invalid reviews payload.' });
});

// ================= CROSS-DEVICE QR PAYMENT SESSIONS =================
const paymentSessions = new Map();

app.post('/api/payment-sessions', (req, res) => {
  const { ref, amount, channel, itemCount } = req.body || {};
  if (!ref) {
    return res.status(400).json({ error: 'Payment reference (ref) is required.' });
  }
  const existing = paymentSessions.get(ref);
  const session = {
    ref,
    amount: Number(amount) || 0,
    channel: channel || 'QRPh',
    itemCount: Number(itemCount) || 1,
    status: existing ? existing.status : 'PENDING',
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
    paidAt: existing ? existing.paidAt : null
  };
  paymentSessions.set(ref, session);
  res.status(200).json({ success: true, session });
});

app.get('/api/payment-sessions/:ref', (req, res) => {
  const ref = req.params.ref;
  const session = paymentSessions.get(ref);
  if (!session) {
    return res.status(404).json({ status: 'NOT_FOUND' });
  }
  res.status(200).json(session);
});

app.post('/api/payment-sessions/:ref/confirm', (req, res) => {
  const ref = req.params.ref;
  const { amount, channel, itemCount } = req.body || {};
  const existing = paymentSessions.get(ref) || {
    ref,
    amount: Number(amount) || 0,
    channel: channel || 'QRPh',
    itemCount: Number(itemCount) || 1,
    createdAt: new Date().toISOString()
  };
  const confirmed = {
    ...existing,
    amount: amount !== undefined ? Number(amount) : existing.amount,
    channel: channel || existing.channel,
    itemCount: itemCount !== undefined ? Number(itemCount) : existing.itemCount,
    status: 'CONFIRMED',
    paidAt: new Date().toISOString()
  };
  paymentSessions.set(ref, confirmed);
  res.status(200).json({ success: true, session: confirmed });
});

app.post('/api/payment-sessions/:ref/cancel', (req, res) => {
  const ref = req.params.ref;
  const existing = paymentSessions.get(ref) || {
    ref,
    createdAt: new Date().toISOString()
  };
  const cancelled = {
    ...existing,
    status: 'CANCELLED',
    cancelledAt: new Date().toISOString()
  };
  paymentSessions.set(ref, cancelled);
  res.status(200).json({ success: true, session: cancelled });
});

// ================= START SERVER =================
initDatabase().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    const lanIp = getLocalIPv4();
    console.log('Haraya Aklatan Server running:');
    console.log(`  Local:   http://localhost:${PORT}/main/index.html`);
    console.log(`  Network: http://${lanIp}:${PORT}/main/index.html`);
    console.log(
      `  Storage: ${mongoCollection ? 'MongoDB Atlas (' + MONGODB_DB_NAME + ')' : DB_FILE}`
    );
  });
});
