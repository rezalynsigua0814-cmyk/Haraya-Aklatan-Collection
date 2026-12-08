// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'database.json');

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
const DEFAULT_DB = {
  users: [],
  books: [],
  orders: [],
  submissions: [],
  categories: [],
  authors: [],
  incidents: [],
  notifications: [],
  wishlists: {}
};

function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
      return { ...DEFAULT_DB, wishlists: {} };
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      ...DEFAULT_DB,
      ...parsed,
      wishlists:
        parsed.wishlists && typeof parsed.wishlists === 'object'
          ? parsed.wishlists
          : {}
    };
  } catch (err) {
    console.error('Error reading database.json:', err.message);
    return { ...DEFAULT_DB, wishlists: {} };
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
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

function mergeUserFieldsSafe(existingUser = {}, incomingUser = {}) {
  const cleanIncoming = Object.fromEntries(
    Object.entries(incomingUser || {}).filter(
      ([, v]) => v !== undefined && v !== null && v !== ''
    )
  );
  const merged = {
    ...existingUser,
    ...cleanIncoming
  };

  const incDob = String((incomingUser && incomingUser.dob) || '').trim();
  const extDob = String((existingUser && existingUser.dob) || '').trim();
  if (!incDob || /^verified\s*dob$/i.test(incDob)) {
    if (extDob && !/^verified\s*dob$/i.test(extDob)) {
      merged.dob = extDob;
    }
  }

  const incAge = String((incomingUser && incomingUser.age) ?? '').trim();
  const extAge = String((existingUser && existingUser.age) ?? '').trim();
  if (!incAge || /^n\/a$/i.test(incAge)) {
    if (extAge && !/^n\/a$/i.test(extAge)) {
      merged.age = extAge;
    }
  }

  if (!merged.password && existingUser && existingUser.password) {
    merged.password = existingUser.password;
  }

  if (existingUser.guardian || incomingUser.guardian) {
    merged.guardian = {
      ...(existingUser.guardian || {}),
      ...(incomingUser.guardian || {})
    };
  }
  if (existingUser.minor || incomingUser.minor) {
    merged.minor = {
      ...(existingUser.minor || {}),
      ...(incomingUser.minor || {})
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

// ================= FULL DATABASE ROUTE (CROSS-DEVICE SYNC) =================
app.get('/api/database', (req, res) => {
  const db = readDB();
  const now = Date.now();
  res.status(200).json({
    ...db,
    serverTime: now,
    serverIso: new Date(now).toISOString()
  });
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
    // Preserve original server-verified sign-up timestamp and Customer ID on re-save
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
    // New registration: enforce authoritative real-time server timestamp & unique Customer ID
    const proposedId = normalizeCustomerId(payload.customerId || payload.userId);
    const idAlreadyTaken =
      proposedId &&
      users.some((u) => u && normalizeCustomerId(u.customerId || u.userId) === proposedId);
    const resolvedCid =
      proposedId && !idAlreadyTaken
        ? proposedId
        : generateServerCustomerId(users, serverNow);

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
    const existingList = Array.isArray(db.users) ? db.users : [];
    db.users = req.body.map((u, i) => {
      if (!u || typeof u !== 'object') return u;
      const cid = ensureCustomerId(u, i);
      const prevMatch = existingList.find(
        (ex) => ex && normalizeCustomerId(ex.customerId || ex.userId) === cid
      );
      return {
        ...mergeUserFieldsSafe(prevMatch || {}, u),
        customerId: cid
      };
    });
    writeDB(db);
    return res.status(200).json({ success: true, count: db.users.length });
  }

  const payload = { ...(req.body || {}) };
  const idx = findUserIndex(db.users, {
    customerId: payload.customerId || payload.userId,
    username: payload.username
  });
  payload.customerId = ensureCustomerId(payload, idx > -1 ? idx : db.users.length);
  if (idx > -1) {
    db.users[idx] = mergeUserFieldsSafe(db.users[idx], payload);
  } else {
    db.users.push(mergeUserFieldsSafe({}, payload));
  }
  writeDB(db);
  res.status(200).json({ success: true, user: payload });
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

  // Handle full array sync from catalog-data.js
  if (Array.isArray(req.body)) {
    db.orders = req.body;
    writeDB(db);
    return res.status(200).json({ success: true, count: db.orders.length });
  }

  // Handle single order creation
  const order = req.body;
  if (!order || typeof order !== 'object') {
    return res.status(400).json({ error: 'Invalid order payload.' });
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

  // Automatically remove rented book(s) from the customer's wishlist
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
    db.books = req.body;
  } else if (req.body && typeof req.body === 'object') {
    db.books.push(req.body);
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
  const merged = {
    ...db,
    ...incoming,
    users: Array.isArray(incoming.users) ? incoming.users : db.users,
    books: Array.isArray(incoming.books) ? incoming.books : db.books,
    orders: Array.isArray(incoming.orders) ? incoming.orders : db.orders,
    submissions: Array.isArray(incoming.submissions) ? incoming.submissions : db.submissions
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
    db.submissions.push(req.body);
  }
  writeDB(db);
  res.status(200).json({ success: true, count: db.submissions.length });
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
});
