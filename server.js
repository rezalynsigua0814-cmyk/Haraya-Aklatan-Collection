// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;

// ================= DATABASE PATH & PERSISTENCE SETUP =================
const DEFAULT_DB = {
  users: [],
  books: [],
  orders: [],
  submissions: [],
  categories: [],
  authors: [],
  incidents: [],
  reviews: {},
  notifications: [],
  wishlists: {},
  lastResetAt: 0
};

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

      // Seed the persistent disk once from the repo's database.json if not yet present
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

// Provide the PC's LAN IP so Device A can generate a phone-scannable QR URL
app.get('/api/network-info', (req, res) => {
  res.status(200).json({
    lanIp: getLocalIPv4(),
    port: PORT
  });
});

// Authoritative real-time clock endpoint for all connected devices
app.get('/api/server-time', (req, res) => {
  const now = Date.now();
  res.status(200).json({
    now,
    iso: new Date(now).toISOString()
  });
});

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
    lastResetAt: Number(safeObj.lastResetAt) || 0
  };
}

function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = normalizeDbShape(DEFAULT_DB);
      writeDB(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    if (!raw || !raw.trim()) {
      return normalizeDbShape(DEFAULT_DB);
    }
    const parsed = JSON.parse(raw);
    return normalizeDbShape(parsed);
  } catch (err) {
    console.error('Error reading database.json:', err.message);
    return normalizeDbShape(DEFAULT_DB);
  }
}

function writeDB(data) {
  try {
    const normalized = normalizeDbShape(data);
    const dir = path.dirname(DB_FILE);
    fs.mkdirSync(dir, { recursive: true });
    const tempFile = `${DB_FILE}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(normalized, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
    return true;
  } catch (err) {
    console.error('Error writing database.json:', err.message);
    return false;
  }
}

function normalizeUsername(val) {
  return String(val || '')
    .replace(/^@+/, '')
    .replace(/_/g, '')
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

function deduplicateBooksServer(booksList) {
  const map = new Map();
  (Array.isArray(booksList) ? booksList : []).forEach((b, idx) => {
    if (!b || typeof b !== 'object') return;
    const rawId = String(b.bookId || '');
    const m = rawId.match(/(\d+)/);
    const num = m
      ? parseInt(m[1], 10)
      : parseInt(String(b.id || ''), 10) || idx + 1;
    const cleanId = `BK-${String(num).padStart(3, '0')}`;
    const prev = map.get(cleanId);
    map.set(cleanId, {
      ...(prev || {}),
      ...b,
      id: num,
      bookId: cleanId
    });
  });
  return Array.from(map.values()).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
}

function getManilaYearMonth(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(dateObj);
  const year = parts.find((p) => p.type === 'year')?.value || String(dateObj.getFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(dateObj.getMonth() + 1).padStart(2, '0');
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

  return incoming.map((u, i) => {
    if (!u || typeof u !== 'object') return u;
    const matchIdx = findUserIndex(existing, {
      customerId: u.customerId || u.userId,
      username: u.username
    });
    const prevMatch = matchIdx > -1 ? existing[matchIdx] : {};
    const merged = mergeUserFieldsSafe(prevMatch, u);
    const cid = ensureCustomerId(merged, i);
    return {
      ...merged,
      customerId: cid,
      userId: cid
    };
  });
}

// ================= FULL DATABASE ROUTE (CROSS-DEVICE SYNC & FORCE WIPE) =================
app.get('/api/database', (req, res) => {
  const db = readDB();
  const now = Date.now();
  res.status(200).json({
    ...db,
    serverTime: now,
    serverIso: new Date(now).toISOString()
  });
});

app.post('/api/reset-all', (req, res) => {
  const resetAt = Date.now();
  const freshDb = {
    users: [],
    books: [],
    orders: [],
    submissions: [],
    categories: [],
    authors: [],
    incidents: [],
    reviews: {},
    notifications: [],
    wishlists: {},
    lastResetAt: resetAt
  };
  paymentSessions.clear();
  writeDB(freshDb);
  res.status(200).json({ success: true, wiped: true, resetAt, db: freshDb });
});

// ================= AUTH & USERS ROUTES =================
app.get('/api/users', (req, res) => {
  const db = readDB();
  res.status(200).json(db.users || []);
});

app.post('/api/signup', (req, res) => {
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
    // Always generate the next ascending sequence ID for new sign-ups so prior/deleted IDs are never stolen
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
  writeDB(db);
  res.status(200).json({
    success: true,
    user: savedUser,
    serverTime: serverNow.getTime(),
    serverIso
  });
});

app.post('/api/login', (req, res) => {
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
    db.users = users;
    writeDB(db);
  }

  res.status(200).json({
    success: true,
    user: matchedIndex > -1 ? users[matchedIndex] : user
  });
});

// Sync full user list (array) or upsert single user
app.post('/api/users', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.users = req.body.length === 0 ? [] : mergeUsersListSafe(db.users, req.body);
    writeDB(db);
    return res.status(200).json({ success: true, count: db.users.length });
  }

  const payload = { ...(req.body || {}) };
  if (payload.forceWipe === true) {
    db.users = [];
    writeDB(db);
    return res.status(200).json({ success: true, count: 0 });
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
  writeDB(db);
  res.status(200).json({ success: true, user: idx > -1 ? db.users[idx] : db.users[db.users.length - 1] });
});

// Update user password / profile (used by Forgot Password & Settings)
function handleUserUpdate(req, res) {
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
  writeDB(db);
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

app.post('/api/wishlist/toggle', (req, res) => {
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
  writeDB(db);
  res.status(200).json({ success: true, added, wishlist: list });
});

// ================= ORDERS ROUTES =================
app.get('/api/orders', (req, res) => {
  const db = readDB();
  res.status(200).json(db.orders || []);
});

app.post('/api/orders', (req, res) => {
  const db = readDB();

  if (Array.isArray(req.body)) {
    db.orders = req.body;
    writeDB(db);
    return res.status(200).json({ success: true, count: db.orders.length });
  }

  const order = req.body;
  if (!order || typeof order !== 'object') {
    return res.status(400).json({ error: 'Invalid order payload.' });
  }

  if (order.forceWipe === true) {
    db.orders = [];
    writeDB(db);
    return res.status(200).json({ success: true, count: 0 });
  }

  const orders = Array.isArray(db.orders) ? db.orders : [];
  const orderId = order.orderId || order.id;
  const existingIdx = orderId
    ? orders.findIndex((o) => o && (o.orderId === orderId || o.id === orderId))
    : -1;

  if (existingIdx > -1) {
    orders[existingIdx] = { ...orders[existingIdx], ...order };
  } else {
    orders.push(order);
  }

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

  db.orders = orders;
  writeDB(db);
  res.status(201).json({ success: true, order });
});

// ================= CATALOG / BOOKS & SUBMISSIONS ROUTES =================
app.get('/api/books', (req, res) => {
  const db = readDB();
  res.status(200).json(db.books || []);
});

app.post('/api/books', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.books = req.body.length === 0 ? [] : deduplicateBooksServer(req.body);
  } else if (req.body && typeof req.body === 'object') {
    if (req.body.forceWipe === true) {
      db.books = [];
    } else {
      db.books = deduplicateBooksServer([...(db.books || []), req.body]);
    }
  }
  writeDB(db);
  res.status(200).json({ success: true, count: db.books.length });
});

app.get('/api/catalog', (req, res) => {
  const db = readDB();
  res.status(200).json(db);
});

app.post('/api/catalog', (req, res) => {
  const db = readDB();
  const incoming = req.body && typeof req.body === 'object' ? req.body : {};
  const isWipe = incoming.forceWipe === true;

  const merged = {
    ...db,
    ...incoming,
    users: Array.isArray(incoming.users)
      ? (incoming.users.length === 0 && isWipe ? [] : mergeUsersListSafe(db.users, incoming.users))
      : db.users,
    books: Array.isArray(incoming.books)
      ? (incoming.books.length === 0 ? [] : deduplicateBooksServer(incoming.books))
      : db.books,
    orders: Array.isArray(incoming.orders) ? incoming.orders : db.orders,
    submissions: Array.isArray(incoming.submissions) ? incoming.submissions : db.submissions,
    categories: Array.isArray(incoming.categories) ? incoming.categories : db.categories,
    authors: Array.isArray(incoming.authors) ? incoming.authors : db.authors,
    incidents: Array.isArray(incoming.incidents) ? incoming.incidents : db.incidents,
    reviews:
      incoming.reviews && typeof incoming.reviews === 'object' && !Array.isArray(incoming.reviews)
        ? incoming.reviews
        : db.reviews,
    notifications: Array.isArray(incoming.notifications) ? incoming.notifications : db.notifications,
    wishlists:
      incoming.wishlists && typeof incoming.wishlists === 'object'
        ? incoming.wishlists
        : db.wishlists,
    lastResetAt: Number(incoming.lastResetAt) || db.lastResetAt || 0
  };
  writeDB(merged);
  res.status(200).json({ success: true });
});

app.get('/api/submissions', (req, res) => {
  const db = readDB();
  res.status(200).json(db.submissions || []);
});

app.post('/api/submissions', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.submissions = req.body;
  } else if (req.body && typeof req.body === 'object') {
    if (req.body.forceWipe === true) {
      db.submissions = [];
    } else {
      db.submissions = Array.isArray(db.submissions) ? [...db.submissions, req.body] : [req.body];
    }
  }
  writeDB(db);
  res.status(200).json({ success: true, count: db.submissions.length });
});

// ================= NOTIFICATIONS ROUTES =================
app.get('/api/notifications', (req, res) => {
  const db = readDB();
  res.status(200).json(Array.isArray(db.notifications) ? db.notifications : []);
});

app.post('/api/notifications', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.notifications = req.body;
    writeDB(db);
    return res.status(200).json({ success: true, count: db.notifications.length });
  }
  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  if (payload.forceWipe === true) {
    db.notifications = [];
    writeDB(db);
    return res.status(200).json({ success: true, count: 0 });
  }
  const list = Array.isArray(db.notifications) ? db.notifications : [];
  list.push(payload);
  db.notifications = list;
  writeDB(db);
  res.status(200).json({ success: true, count: db.notifications.length, notification: payload });
});

// ================= INCIDENTS & REVIEWS ROUTES =================
app.get('/api/incidents', (req, res) => {
  const db = readDB();
  res.status(200).json(Array.isArray(db.incidents) ? db.incidents : []);
});

app.post('/api/incidents', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.incidents = req.body;
    writeDB(db);
    return res.status(200).json({ success: true, count: db.incidents.length });
  }
  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  if (payload.forceWipe === true) {
    db.incidents = [];
    writeDB(db);
    return res.status(200).json({ success: true, count: 0 });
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
  writeDB(db);
  res.status(200).json({ success: true, count: db.incidents.length, incident: payload });
});

app.get('/api/reviews', (req, res) => {
  const db = readDB();
  res.status(200).json(
    db.reviews && typeof db.reviews === 'object' && !Array.isArray(db.reviews)
      ? db.reviews
      : {}
  );
});

app.post('/api/reviews', (req, res) => {
  const db = readDB();
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (req.body.forceWipe === true) {
      db.reviews = {};
      writeDB(db);
      return res.status(200).json({ success: true, wiped: true });
    }
    if (req.body.reviews && typeof req.body.reviews === 'object' && !Array.isArray(req.body.reviews)) {
      db.reviews = req.body.reviews;
      writeDB(db);
      return res.status(200).json({ success: true });
    }
    db.reviews = req.body;
    writeDB(db);
    return res.status(200).json({ success: true });
  }
  res.status(400).json({ error: 'Invalid reviews payload.' });
});

// ================= CROSS-DEVICE QR PAYMENT SESSIONS =================
const paymentSessions = new Map();

// Device A registers a pending QR payment session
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

// Device A polls this endpoint to detect CONFIRMED or CANCELLED from Device B
app.get('/api/payment-sessions/:ref', (req, res) => {
  const ref = req.params.ref;
  const session = paymentSessions.get(ref);
  if (!session) {
    return res.status(404).json({ status: 'NOT_FOUND' });
  }
  res.status(200).json(session);
});

// Device B confirms payment from frontend/pay.html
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

// Device B cancels payment from frontend/pay.html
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
app.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalIPv4();
  console.log('Haraya Aklatan Server running:');
  console.log(`  Local:   http://localhost:${PORT}/main/index.html`);
  console.log(`  Network: http://${lanIp}:${PORT}/main/index.html`);
  console.log(`  DB File: ${DB_FILE}`);
});
