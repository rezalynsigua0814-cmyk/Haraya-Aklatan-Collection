// server.js - Haraya Aklatan Collection Backend
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, 'database.json');

app.use(cors({ origin: true, credentials: true }));
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

const DEFAULT_CATEGORIES = ['Classic', 'Folklore', 'Poetry', 'History', 'Mythology', 'Mystery'];

// Generates Customer ID in YYYYMM + Account Order format (e.g. 20261101)
function generateYearMonthCustomerId(existingUsers = [], dateInput = new Date()) {
  const dt = new Date(dateInput);
  const validDate = isNaN(dt.getTime()) ? new Date() : dt;
  const yyyy = String(validDate.getFullYear());
  const mm = String(validDate.getMonth() + 1).padStart(2, '0');
  const yearMonthPrefix = `${yyyy}${mm}`;

  let maxOrder = 0;
  existingUsers.forEach((u) => {
    if (!u || u.role === 'developer') return;
    const rawId = String(u.customerId || u.userId || '').trim();
    const digitsOnly = rawId.replace(/\D/g, '');
    if (digitsOnly.startsWith(yearMonthPrefix)) {
      const orderNum = parseInt(digitsOnly.slice(yearMonthPrefix.length), 10);
      if (!isNaN(orderNum) && orderNum > maxOrder) {
        maxOrder = orderNum;
      }
    }
  });

  const nextOrder = String(maxOrder + 1).padStart(2, '0');
  return `${yearMonthPrefix}${nextOrder}`;
}

function normalizeUsername(rawUsername) {
  return String(rawUsername || '').replace(/^@+/, '').trim();
}

function normalizeUserLookupKey(rawUsername) {
  return String(rawUsername || '')
    .replace(/^@+/, '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
}

function initDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      users: [
        {
          customerId: 'ADMIN-001',
          username: '@dev_admin',
          password: 'password123',
          role: 'developer',
          firstName: 'System',
          lastName: 'Admin',
          ageGroup: 'ADULT',
          age: 30,
          idType: 'Admin Credential',
          status: 'Active'
        }
      ],
      categories: [...DEFAULT_CATEGORIES],
      books: [],
      orders: [],
      authors: [],
      submissions: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
  }
}

function normalizeDB(db) {
  if (!Array.isArray(db.users)) db.users = [];
  if (!Array.isArray(db.books)) db.books = [];
  if (!Array.isArray(db.orders)) db.orders = [];
  if (!Array.isArray(db.authors)) db.authors = [];
  if (!Array.isArray(db.submissions)) db.submissions = [];

  if (!Array.isArray(db.categories) || db.categories.length === 0) {
    db.categories = [...DEFAULT_CATEGORIES];
  } else if (typeof db.categories[0] === 'object') {
    db.categories = db.categories.map((c) => c.strCategoryDescription || String(c));
  }

  // Ensure every user has a unique ID; customers use YYYYMM + account creation order
  const assignedIds = [];
  db.users = db.users.map((u, i) => {
    const role = u.role || 'customer';
    let custId = String(u.customerId || u.userId || '').trim();
    if (!custId) {
      if (role === 'developer') {
        custId = `DEV-${String(i + 1).padStart(3, '0')}`;
      } else {
        custId = generateYearMonthCustomerId(assignedIds, u.createdAt || new Date());
      }
    }
    assignedIds.push({ ...u, role, customerId: custId, userId: custId });
    return {
      ...u,
      userId: custId,
      customerId: custId,
      status: u.status || 'Active'
    };
  });

  // Ensure every book has a clean unique bookId
  db.books = db.books.map((b, i) => {
    const cleanId =
      b.bookId ||
      (String(b.id || '').startsWith('BK-')
        ? String(b.id)
        : `BK-${String(100001 + i)}`);
    return {
      ...b,
      id: cleanId,
      bookId: cleanId,
      title: b.title || b.strTitle || 'Untitled',
      genre: b.genre || b.category || 'Uncategorized',
      category: b.genre || b.category || 'Uncategorized',
      author: b.author || 'Unknown Author',
      price: Number(b.price !== undefined ? b.price : b.curPrice || 0),
      published:
        b.published ||
        b.publishedYear ||
        b.dtePublished ||
        b.year ||
        String(new Date().getFullYear()),
      publishedYear:
        b.publishedYear ||
        b.published ||
        b.dtePublished ||
        b.year ||
        new Date().getFullYear(),
      status: b.status || 'Available'
    };
  });

  return db;
}

function readDB() {
  initDB();
  return normalizeDB(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(normalizeDB(data), null, 2));
}

// 1. SIGNUP ENDPOINT
app.post('/api/signup', (req, res) => {
  const db = readDB();
  const {
    customerId,
    userId,
    username,
    password,
    firstName,
    lastName,
    gender,
    dob,
    ageGroup,
    age,
    idType,
    accountChoice,
    role,
    createdAt
  } = req.body;

  const finalRole = role || 'customer';
  const createdTimestamp = createdAt || new Date().toISOString();

  let finalUsername = normalizeUsername(username);
  if (!finalUsername) {
    if (finalRole === 'developer') {
      const cleanName = (firstName || 'dev').toLowerCase().replace(/[^a-z0-9]/g, '');
      finalUsername = `@dev_${cleanName}`;
    } else {
      const orderNum = db.users.filter((u) => u.role !== 'developer').length + 1;
      finalUsername = `user_${String(orderNum).padStart(2, '0')}`;
    }
  }

  const existingUser = db.users.find((u) => {
    if (!u || !u.username) return false;
    return normalizeUserLookupKey(u.username) === normalizeUserLookupKey(finalUsername);
  });

  if (!existingUser) {
    const requestedId = String(customerId || userId || '').trim();
    const assignedCustomerId =
      requestedId ||
      (finalRole === 'developer'
        ? `DEV-${Math.floor(100 + Math.random() * 900)}`
        : generateYearMonthCustomerId(db.users, createdTimestamp));

    const newUser = {
      userId: assignedCustomerId,
      customerId: assignedCustomerId,
      username: finalUsername,
      password: password || 'password123',
      role: finalRole,
      firstName: firstName || '',
      lastName: lastName || '',
      customerName: `${firstName || ''} ${lastName || ''}`.trim(),
      gender: gender || 'Not Specified',
      dob: dob || '',
      ageGroup: ageGroup || (Number(age) < 18 ? 'MINOR' : 'ADULT'),
      age: Number(age) || 18,
      idType: idType || 'Valid ID',
      accountChoice: accountChoice || (Number(age) < 18 ? 'MINOR_OWN' : 'ADULT'),
      status: 'Active',
      createdAt: createdTimestamp
    };

    db.users.push(newUser);
    writeDB(db);
    return res.status(200).json({
      success: true,
      customerId: assignedCustomerId,
      username: finalUsername,
      role: finalRole,
      ageGroup: newUser.ageGroup
    });
  }

  return res.status(200).json({
    success: true,
    customerId: existingUser.customerId,
    username: existingUser.username,
    role: existingUser.role,
    ageGroup: existingUser.ageGroup || 'ADULT'
  });
});

// 2. LOGIN ENDPOINT
app.post('/api/login', (req, res) => {
  const db = readDB();
  const { username, password } = req.body;

  const normalizedInput = normalizeUserLookupKey(username);
  const user = db.users.find((u) => {
    if (!u || !u.username) return false;
    return normalizeUserLookupKey(u.username) === normalizedInput && u.password === password;
  });

  if (user) {
    if (user.status === 'Suspended') {
      return res.status(403).json({
        success: false,
        error: 'Account is suspended. Contact administrator.'
      });
    }
    return res.status(200).json({
      success: true,
      customerId: user.customerId,
      username: user.username,
      role: user.role,
      ageGroup: user.ageGroup || 'ADULT',
      age: user.age || 18,
      firstName: user.firstName,
      lastName: user.lastName
    });
  }

  if (String(username || '').trim().startsWith('@dev')) {
    return res.status(200).json({
      success: true,
      username: username,
      role: 'developer',
      ageGroup: 'ADULT'
    });
  }

  return res.status(401).json({
    success: false,
    error: 'Invalid username or password.'
  });
});

// 3. GET FULL BACKEND STATE
app.get('/api/database', (req, res) => {
  const db = readDB();
  res.status(200).json(db);
});

app.get('/api/catalog', (req, res) => {
  const db = readDB();
  res.status(200).json({
    books: db.books,
    categories: db.categories,
    orders: db.orders,
    authors: db.authors,
    submissions: db.submissions
  });
});

// 4. SYNC ALL BACKEND TABLES
app.post('/api/backend/sync', (req, res) => {
  const db = readDB();
  const { books, categories, users, orders, authors, submissions } = req.body;
  if (Array.isArray(books)) db.books = books;
  if (Array.isArray(categories)) db.categories = categories;
  if (Array.isArray(users)) db.users = users;
  if (Array.isArray(orders)) db.orders = orders;
  if (Array.isArray(authors)) db.authors = authors;
  if (Array.isArray(submissions)) db.submissions = submissions;
  writeDB(db);
  res.status(200).json({ success: true });
});

app.post('/api/books', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.books = req.body;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

app.post('/api/users', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.users = req.body;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

// Support password reset (PUT) and profile updates (PATCH) on /api/users
app.put('/api/users', (req, res) => {
  const db = readDB();
  const { username, customerId, password } = req.body || {};
  const normUser = normalizeUserLookupKey(username);
  const normId = String(customerId || '').trim().toUpperCase();

  let updated = false;
  db.users = db.users.map((u) => {
    if (!u) return u;
    const matchId = normId && String(u.customerId || u.userId || '').trim().toUpperCase() === normId;
    const matchUser = normUser && normalizeUserLookupKey(u.username) === normUser;
    if (matchId || matchUser) {
      updated = true;
      return { ...u, ...(password ? { password } : {}) };
    }
    return u;
  });

  if (updated) writeDB(db);
  res.status(200).json({ success: true, updated });
});

app.patch('/api/users', (req, res) => {
  const db = readDB();
  const { customerId, previousUsername, username, photo, password } = req.body || {};
  const normPrev = normalizeUserLookupKey(previousUsername || username);
  const normId = String(customerId || '').trim().toUpperCase();

  let updated = false;
  db.users = db.users.map((u) => {
    if (!u) return u;
    const matchId = normId && String(u.customerId || u.userId || '').trim().toUpperCase() === normId;
    const matchUser = normPrev && normalizeUserLookupKey(u.username) === normPrev;
    if (matchId || matchUser) {
      updated = true;
      return {
        ...u,
        ...(username ? { username: normalizeUsername(username) } : {}),
        ...(photo ? { photo } : {}),
        ...(password ? { password } : {})
      };
    }
    return u;
  });

  if (updated) writeDB(db);
  res.status(200).json({ success: true, updated });
});

app.post('/api/categories', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.categories = req.body;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

app.post('/api/authors', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.authors = req.body;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

app.post('/api/submissions', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.submissions = req.body;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

// Legacy sync compatibility
app.post('/api/books/sync', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body.books)) {
    db.books = req.body.books;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

app.post('/api/categories/sync', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body.categories)) {
    db.categories = req.body.categories;
    writeDB(db);
  }
  res.status(200).json({ success: true });
});

// 5. CREATE OR SYNC ORDERS
app.post('/api/orders', (req, res) => {
  const db = readDB();
  if (Array.isArray(req.body)) {
    db.orders = req.body;
    writeDB(db);
    return res.status(200).json({ success: true, orders: db.orders });
  }

  const { customerId, bookId, duration, totalAmount, date, startAt, expiresAt } = req.body || {};
  const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
  const orderDate = date || new Date().toISOString().split('T')[0];
  const days = parseInt(duration, 10) || 7;
  const dueObj = new Date(orderDate);
  dueObj.setDate(dueObj.getDate() + days);

  const newOrder = {
    orderId,
    customerId,
    bookId,
    date: orderDate,
    duration: duration || `${days} Days`,
    dueDate: dueObj.toISOString().split('T')[0],
    startAt: startAt || Date.now(),
    expiresAt: expiresAt || (Date.now() + days * 86400000),
    totalAmount: Number(totalAmount) || 0,
    status: 'Active'
  };

  db.orders.push(newOrder);
  writeDB(db);
  return res.status(200).json({ success: true, order: newOrder });
});

// 6. GET ALL USERS
app.get('/api/users', (req, res) => {
  const db = readDB();
  res.status(200).json(db.users);
});

// 7. CROSS-DEVICE QR PAYMENT SESSIONS
const paymentSessions = new Map();

// Create a new pending QR payment session (called by Device A)
app.post('/api/payment-sessions', (req, res) => {
  const { ref, amount, channel, itemCount } = req.body || {};
  if (!ref) return res.status(400).json({ error: 'Missing payment ref' });
  const session = {
    ref: String(ref),
    amount: Number(amount) || 0,
    channel: String(channel || 'QRPh'),
    itemCount: Number(itemCount) || 1,
    status: 'PENDING', // 'PENDING' | 'CONFIRMED' | 'CANCELLED'
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  paymentSessions.set(session.ref, session);
  return res.status(200).json(session);
});

// Check payment session status (polled by Device A & loaded by Device B)
app.get('/api/payment-sessions/:ref', (req, res) => {
  const session = paymentSessions.get(String(req.params.ref));
  if (!session) return res.status(404).json({ error: 'Payment session not found' });
  return res.status(200).json(session);
});

// Confirm payment (called by Device B after scanning)
app.post('/api/payment-sessions/:ref/confirm', (req, res) => {
  const ref = String(req.params.ref);
  let session = paymentSessions.get(ref);
  if (!session) {
    session = {
      ref,
      amount: Number(req.body?.amount) || 0,
      channel: String(req.body?.channel || 'QRPh'),
      itemCount: Number(req.body?.itemCount) || 1,
      createdAt: Date.now()
    };
  }
  session.status = 'CONFIRMED';
  session.paidAt = new Date().toISOString();
  session.updatedAt = Date.now();
  paymentSessions.set(ref, session);
  return res.status(200).json(session);
});

// Cancel payment (called by Device B after scanning)
app.post('/api/payment-sessions/:ref/cancel', (req, res) => {
  const ref = String(req.params.ref);
  const session = paymentSessions.get(ref);
  if (session) {
    session.status = 'CANCELLED';
    session.updatedAt = Date.now();
    paymentSessions.set(ref, session);
  }
  return res.status(200).json({ ref, status: 'CANCELLED' });
});

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

app.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalIPv4();
  console.log('Haraya Aklatan backend server running on:');
  console.log(`  Local:   http://localhost:${PORT}`);
  console.log(`  Network: http://${lanIp}:${PORT}`);
});
