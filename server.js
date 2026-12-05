const express = require('express');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'database.json');

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(express.static(__dirname));

const DEFAULT_DB = {
  users: [],
  books: [
    {
      id: 'bk-101',
      title: 'Noli Me Tángere',
      author: 'José Rizal',
      genre: 'Classic',
      year: '1887',
      audience: 'All Age (General Patronage)',
      cover: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80',
      description: 'A foundational Filipino novel exposing colonial injustices and inspiring national awakening.',
      prices: { 7: 85, 15: 150, 30: 250, 60: 450, 90: 600 },
      isTopPick: true
    },
    {
      id: 'bk-102',
      title: 'El Filibusterismo',
      author: 'José Rizal',
      genre: 'Classic',
      year: '1891',
      audience: 'All Age (General Patronage)',
      cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
      description: 'The darker sequel to Noli Me Tángere following Simoun and his quest for reform and reckoning.',
      prices: { 7: 85, 15: 150, 30: 250, 60: 450, 90: 600 },
      isTopPick: true
    },
    {
      id: 'bk-103',
      title: 'Ibong Adarna',
      author: 'José de la Cruz',
      genre: 'Folklore',
      year: '1800',
      audience: 'All Age (General Patronage)',
      cover: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=600&q=80',
      description: 'An epic Filipino corrido about three princes searching for a mythical healing bird.',
      prices: { 7: 75, 15: 130, 30: 220, 60: 400, 90: 540 },
      isTopPick: true
    },
    {
      id: 'bk-104',
      title: "Dekada '70",
      author: 'Lualhati Bautista',
      genre: 'History',
      year: '1983',
      audience: '18+ (Adult)',
      cover: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=600&q=80',
      description: 'A gripping portrait of a Filipino family navigating political turmoil during the 1970s.',
      prices: { 7: 95, 15: 165, 30: 280, 60: 490, 90: 650 },
      isTopPick: false
    }
  ],
  orders: [],
  wishlists: {},
  notifications: [],
  uploads: [],
  reports: [],
  feedback: []
};

function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2));
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      ...DEFAULT_DB,
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      books: Array.isArray(parsed.books) && parsed.books.length ? parsed.books : DEFAULT_DB.books,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      wishlists: parsed.wishlists && typeof parsed.wishlists === 'object' ? parsed.wishlists : {},
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      uploads: Array.isArray(parsed.uploads) ? parsed.uploads : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : []
    };
  } catch (err) {
    console.error('Error reading DB:', err);
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function generateCustomerId(users) {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `${yyyy}${mm}`;
  const matching = users.filter((u) => String(u.customerId || '').startsWith(prefix));
  const seq = String(matching.length + 1).padStart(3, '0');
  return `${prefix}${seq}`;
}

function generateOrderId(orders) {
  const num = 2002950 + orders.length + 1;
  return String(num).padStart(8, '0');
}

function calculateAge(dob) {
  if (!dob) return 18;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return 18;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

// Root redirect
app.get('/', (req, res) => {
  res.redirect('/frontend/login.html');
});

// ================= AUTHENTICATION (CUSTOMER ID + PASSWORD) =================
app.post('/api/register', (req, res) => {
  const db = readDB();
  const { fullName, username, email, password, dob, gender } = req.body || {};

  if (!fullName || !username || !password) {
    return res.status(400).json({ error: 'Full Name, Username, and Password are required.' });
  }

  const age = calculateAge(dob);
  const accountType = age < 18 ? 'MINOR' : 'ADULT';
  const customerId = generateCustomerId(db.users);

  const newUser = {
    customerId,
    fullName: String(fullName).trim(),
    username: String(username).trim(),
    email: String(email || '').trim(),
    password: String(password),
    dob: dob || '',
    gender: gender || 'Prefer not to say',
    age,
    accountType,
    status: 'Active',
    isDeactivated: false,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  db.wishlists[customerId] = [];
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    customerId,
    title: 'Welcome to Haraya Aklatan!',
    message: `Your Customer ID is ${customerId}. Use this ID and your password whenever you sign in.`,
    read: false,
    createdAt: new Date().toISOString()
  });

  writeDB(db);
  const safeUser = { ...newUser };
  delete safeUser.password;
  res.json({ success: true, user: safeUser });
});

app.post('/api/login', (req, res) => {
  const db = readDB();
  const { customerId, password } = req.body || {};

  if (!customerId || !password) {
    return res.status(400).json({ error: 'Please enter your Customer ID and Password.' });
  }

  const normalizedId = String(customerId).trim().toLowerCase();
  const user = db.users.find(
    (u) => String(u.customerId || '').trim().toLowerCase() === normalizedId
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid Customer ID or Password.' });
  }

  if (user.isDeactivated || String(user.status || '').toLowerCase() === 'deactivated') {
    return res.status(403).json({
      error: 'This account has been deleted/deactivated and can no longer be accessed.'
    });
  }

  if (String(user.password) !== String(password)) {
    return res.status(401).json({ error: 'Invalid Customer ID or Password.' });
  }

  const safeUser = { ...user };
  delete safeUser.password;
  res.json({ success: true, user: safeUser });
});

// ================= CATALOG =================
app.get('/api/books', (req, res) => {
  const db = readDB();
  res.json({ books: db.books });
});

// ================= WISHLIST =================
app.get('/api/wishlist/:customerId', (req, res) => {
  const db = readDB();
  const cid = String(req.params.customerId || '').trim();
  const list = Array.isArray(db.wishlists[cid]) ? db.wishlists[cid].map(String) : [];
  res.json({ wishlist: list });
});

app.post('/api/wishlist/toggle', (req, res) => {
  const db = readDB();
  const { customerId, bookId } = req.body || {};
  if (!customerId || !bookId) {
    return res.status(400).json({ error: 'customerId and bookId are required.' });
  }

  const cid = String(customerId).trim();
  const bid = String(bookId).trim();
  if (!Array.isArray(db.wishlists[cid])) db.wishlists[cid] = [];

  const idx = db.wishlists[cid].map(String).indexOf(bid);
  let added = false;
  if (idx >= 0) {
    db.wishlists[cid].splice(idx, 1);
    added = false;
  } else {
    db.wishlists[cid].push(bid);
    added = true;
  }

  writeDB(db);
  res.json({ success: true, added, wishlist: db.wishlists[cid].map(String) });
});

// ================= RENTALS & LIFECYCLE =================
app.get('/api/orders/:customerId', (req, res) => {
  const db = readDB();
  const cid = String(req.params.customerId || '').trim();
  const now = Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  let dirty = false;

  const userOrders = db.orders.filter((o) => String(o.customerId) === cid);

  // Sync expiration states & 24-hour expiration notifications
  userOrders.forEach((order) => {
    const exp = new Date(order.expiresAt).getTime();
    if (exp <= now && order.status !== 'Expired') {
      order.status = 'Expired';
      dirty = true;
    } else if (exp > now && exp - now <= ONE_DAY_MS) {
      const notifId = `exp-warn-${order.orderId}`;
      const exists = db.notifications.some((n) => n.id === notifId);
      if (!exists) {
        db.notifications.unshift({
          id: notifId,
          customerId: cid,
          title: 'Rental Expiring Soon (1 Day Left)',
          message: `"${order.bookTitle}" expires within 24 hours. You can re-rent it now from your Library to continue reading.`,
          read: false,
          createdAt: new Date().toISOString()
        });
        dirty = true;
      }
    }
  });

  if (dirty) writeDB(db);

  // Newest to oldest
  userOrders.sort((a, b) => new Date(b.rentedAt) - new Date(a.rentedAt));
  res.json({ orders: userOrders });
});

app.post('/api/rent', (req, res) => {
  const db = readDB();
  const { customerId, bookId, days, price, paymentMethod } = req.body || {};

  if (!customerId || !bookId || !days) {
    return res.status(400).json({ error: 'Missing required rental details.' });
  }

  const cid = String(customerId).trim();
  const bid = String(bookId).trim();
  const book = db.books.find((b) => String(b.id) === bid);
  if (!book) {
    return res.status(404).json({ error: 'Book not found.' });
  }

  const now = Date.now();
  const durationDays = Number(days) || 7;
  const expiresAt = new Date(now + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const orderId = generateOrderId(db.orders);

  const newOrder = {
    orderId,
    customerId: cid,
    bookId: bid,
    bookTitle: book.title,
    bookAuthor: book.author,
    bookCover: book.cover,
    bookGenre: book.genre,
    days: durationDays,
    price: Number(price) || (book.prices && book.prices[durationDays]) || 85,
    paymentMethod: paymentMethod || 'GCash / QRPh',
    status: 'Active',
    rentedAt: new Date(now).toISOString(),
    expiresAt
  };

  // Rule 1 & 2: New active record moves book to Current Reads (past expired records stay in history)
  db.orders.unshift(newOrder);

  // Rule 3: If book is on Wishlist, remove it from Wishlist automatically
  if (Array.isArray(db.wishlists[cid])) {
    db.wishlists[cid] = db.wishlists[cid].filter((id) => String(id) !== bid);
  }

  db.notifications.unshift({
    id: `rent-${orderId}`,
    customerId: cid,
    title: 'Rental Confirmed',
    message: `"${book.title}" (${durationDays} days) has been added to your Current Reads.`,
    read: false,
    createdAt: new Date(now).toISOString()
  });

  writeDB(db);
  res.json({
    success: true,
    order: newOrder,
    wishlist: Array.isArray(db.wishlists[cid]) ? db.wishlists[cid].map(String) : []
  });
});

// ================= NOTIFICATIONS =================
app.get('/api/notifications/:customerId', (req, res) => {
  const db = readDB();
  const cid = String(req.params.customerId || '').trim();
  const items = db.notifications
    .filter((n) => String(n.customerId) === cid)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ notifications: items });
});

app.post('/api/notifications/read-all', (req, res) => {
  const db = readDB();
  const cid = String((req.body && req.body.customerId) || '').trim();
  db.notifications.forEach((n) => {
    if (String(n.customerId) === cid) n.read = true;
  });
  writeDB(db);
  res.json({ success: true });
});

// ================= CUSTOMER BOOK UPLOADS =================
app.get('/api/uploads/:customerId', (req, res) => {
  const db = readDB();
  const cid = String(req.params.customerId || '').trim();
  const items = db.uploads
    .filter((u) => String(u.customerId) === cid)
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  res.json({ uploads: items });
});

app.post('/api/uploads', (req, res) => {
  const db = readDB();
  const payload = req.body || {};
  if (!payload.customerId || !payload.title || !payload.author || !payload.description) {
    return res.status(400).json({ error: 'Title, Author, and Description are required.' });
  }

  const record = {
    id: `upl-${Date.now()}`,
    customerId: String(payload.customerId).trim(),
    title: String(payload.title).trim(),
    author: String(payload.author).trim(),
    genre: payload.genre || 'Classic',
    year: payload.year || String(new Date().getFullYear()),
    audience: payload.audience || 'All Age (General Patronage)',
    coverData: payload.coverData || '',
    manuscriptName: payload.manuscriptName || '',
    prices: payload.prices || { 7: 85, 15: 150, 30: 250, 60: 450, 90: 600 },
    description: String(payload.description).trim(),
    status: 'Pending Review',
    submittedAt: new Date().toISOString()
  };

  db.uploads.unshift(record);
  db.notifications.unshift({
    id: `upl-notif-${Date.now()}`,
    customerId: record.customerId,
    title: 'Book Submitted for Review',
    message: `"${record.title}" was submitted and is pending developer approval (90% uploader share / 10% platform commission).`,
    read: false,
    createdAt: new Date().toISOString()
  });

  writeDB(db);
  res.json({ success: true, upload: record });
});

// ================= START SERVER =================
app.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalIPv4();
  console.log('Haraya Aklatan Server running:');
  console.log(`  Local:   http://localhost:${PORT}/frontend/login.html`);
  console.log(`  Network: http://${lanIp}:${PORT}/frontend/login.html`);
});
