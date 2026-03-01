const express = require('express');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');

const app = express();
const PORT = 3000;

// ──────────────────────────────────────────────
//  ADMIN AUTHENTICATION
// ──────────────────────────────────────────────
const ADMIN_CREDENTIALS = { username: 'admin', password: 'admin123' };
const adminTokens = new Set(); // In-memory token store

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const token = authHeader.split(' ')[1];
  if (!adminTokens.has(token)) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
  next();
}

// ─── Get Local Network IP ───
function getLocalIP() {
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

// Middleware
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ──────────────────────────────────────────────
//  DATA FILE PATHS
// ──────────────────────────────────────────────
const MENU_FILE = path.join(__dirname, '..', 'database', 'menu.json');
const ORDERS_FILE = path.join(__dirname, '..', 'database', 'orders.json');
const SETTINGS_FILE = path.join(__dirname, '..', 'database', 'settings.json');
const TABLES_FILE = path.join(__dirname, '..', 'database', 'tables.json');
const REVIEWS_FILE = path.join(__dirname, '..', 'database', 'reviews.json');

// Helper: read settings with defaults
function readSettings() {
  try {
    const data = fs.readFileSync(SETTINGS_FILE, 'utf8');
    return JSON.parse(data);
  } catch {
    return {
      upiId: 'sanikaghorpade09@okhdfcbank',
      merchantName: 'Hotel Delights',
      upiQrImage: ''
    };
  }
}

function writeSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Helper: read JSON file
function readJSON(filePath) {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// Helper: write JSON file
function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// Helper: read/write tables
function readTables() {
  return readJSON(TABLES_FILE);
}
function writeTables(data) {
  writeJSON(TABLES_FILE, data);
}

// ──────────────────────────────────────────────
//  AUTH API ROUTES
// ──────────────────────────────────────────────

// POST login
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
    const token = generateToken();
    adminTokens.add(token);
    return res.json({ token, message: 'Login successful.' });
  }
  res.status(401).json({ error: 'Invalid username or password.' });
});

// GET verify token
app.get('/api/admin/verify', requireAdmin, (req, res) => {
  res.json({ valid: true });
});

// POST logout
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = req.headers.authorization.split(' ')[1];
  adminTokens.delete(token);
  res.json({ message: 'Logged out.' });
});

// ──────────────────────────────────────────────
//  MENU API ROUTES
// ──────────────────────────────────────────────

// GET all menu items
app.get('/api/menu', (req, res) => {
  const menu = readJSON(MENU_FILE);
  res.json(menu);
});

// POST add new menu item (admin only)
app.post('/api/menu', requireAdmin, (req, res) => {
  const menu = readJSON(MENU_FILE);
  const { name, category, price, description, image } = req.body;

  if (!name || !category || !price) {
    return res.status(400).json({ error: 'Name, category, and price are required.' });
  }

  const duplicate = menu.find(item => item.name.toLowerCase() === name.trim().toLowerCase());
  if (duplicate) {
    return res.status(409).json({ error: `Dish "${name.trim()}" already exists in the menu.` });
  }

  const newItem = {
    id: Date.now().toString(),
    name,
    category,
    price: parseFloat(price),
    description: description || '',
    image: image || '',
    available: true,
    createdAt: new Date().toISOString()
  };

  menu.push(newItem);
  writeJSON(MENU_FILE, menu);
  res.status(201).json(newItem);
});

// PUT update menu item (admin only)
app.put('/api/menu/:id', requireAdmin, (req, res) => {
  const menu = readJSON(MENU_FILE);
  const index = menu.findIndex(item => item.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Menu item not found.' });
  }

  const { name, category, price, description, image, available } = req.body;
  menu[index] = {
    ...menu[index],
    ...(name !== undefined && { name }),
    ...(category !== undefined && { category }),
    ...(price !== undefined && { price: parseFloat(price) }),
    ...(description !== undefined && { description }),
    ...(image !== undefined && { image }),
    ...(available !== undefined && { available })
  };

  writeJSON(MENU_FILE, menu);
  res.json(menu[index]);
});

// DELETE menu item (admin only)
app.delete('/api/menu/:id', requireAdmin, (req, res) => {
  let menu = readJSON(MENU_FILE);
  const index = menu.findIndex(item => item.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Menu item not found.' });
  }

  menu.splice(index, 1);
  writeJSON(MENU_FILE, menu);
  res.json({ message: 'Item deleted successfully.' });
});

// ──────────────────────────────────────────────
//  TABLE MANAGEMENT API ROUTES
// ──────────────────────────────────────────────

// GET all tables (public - for validation)
app.get('/api/tables-list', (req, res) => {
  const tables = readTables();
  res.json(tables.map(t => ({ id: t.id, name: t.name })));
});

// POST create table (admin only)
app.post('/api/tables-manage', requireAdmin, (req, res) => {
  const tables = readTables();
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Table name is required.' });
  }
  const newTable = {
    id: 'tbl-' + Date.now().toString(),
    name: name.trim(),
    createdAt: new Date().toISOString()
  };
  tables.push(newTable);
  writeTables(tables);
  res.status(201).json(newTable);
});

// PUT update table (admin only)
app.put('/api/tables-manage/:id', requireAdmin, (req, res) => {
  const tables = readTables();
  const index = tables.findIndex(t => t.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Table not found.' });
  const { name } = req.body;
  if (name !== undefined) tables[index].name = name.trim();
  writeTables(tables);
  res.json(tables[index]);
});

// DELETE table (admin only)
app.delete('/api/tables-manage/:id', requireAdmin, (req, res) => {
  let tables = readTables();
  const index = tables.findIndex(t => t.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Table not found.' });
  tables.splice(index, 1);
  writeTables(tables);
  res.json({ message: 'Table deleted.' });
});

// ──────────────────────────────────────────────
//  ORDER API ROUTES
// ──────────────────────────────────────────────

// GET all orders (admin only)
app.get('/api/orders', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  // Sort by newest first
  orders.sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
  res.json(orders);
});

// POST place a new order (customer)
app.post('/api/orders', (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const tables = readTables();
  const { tableId, items, customerName, paymentMethod } = req.body;

  if (!tableId || !items || items.length === 0) {
    return res.status(400).json({ error: 'Table ID and at least one item are required.' });
  }

  // Validate table exists
  const table = tables.find(t => t.id === tableId);
  if (!table) {
    return res.status(400).json({ error: 'Invalid table. Please scan a valid QR code.' });
  }

  const totalAmount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const newOrder = {
    id: 'ORD-' + Date.now().toString(),
    tableId: tableId,
    tableName: table.name,
    customerName: customerName || 'Guest',
    items,
    totalAmount,
    status: 'pending_payment',  // pending_payment → confirmed → preparing → ready → completed
    paymentMethod: paymentMethod || 'upi',
    orderTime: new Date().toISOString()
  };

  orders.push(newOrder);
  writeJSON(ORDERS_FILE, orders);
  res.status(201).json(newOrder);
});

// PUT update order status (admin only)
app.put('/api/orders/:id', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const index = orders.findIndex(order => order.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const { status } = req.body;
  if (status) {
    orders[index].status = status;
  }

  writeJSON(ORDERS_FILE, orders);
  res.json(orders[index]);
});

// POST confirm payment (admin only) — moves from pending_payment → confirmed
app.post('/api/orders/:id/confirm-payment', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const index = orders.findIndex(order => order.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const order = orders[index];
  if (order.status !== 'pending_payment') {
    return res.status(400).json({ error: 'Order is not awaiting payment.' });
  }

  const { paymentMethod } = req.body;
  orders[index].status = 'confirmed';
  orders[index].paid = true;
  orders[index].paidAt = new Date().toISOString();
  orders[index].paymentId = 'PAY-' + Date.now();
  if (paymentMethod) orders[index].paymentMethod = paymentMethod;

  writeJSON(ORDERS_FILE, orders);
  res.json({ message: 'Payment confirmed. Order is now active.', order: orders[index] });
});

// POST cancel order (customer - only during pending_payment)
app.post('/api/orders/:id/cancel', (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const index = orders.findIndex(order => order.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const order = orders[index];

  if (order.status === 'cancelled') {
    return res.status(400).json({ error: 'Order is already cancelled.' });
  }
  if (order.status !== 'pending_payment') {
    return res.status(400).json({ error: 'Cannot cancel — payment already confirmed by admin.' });
  }

  orders[index].status = 'cancelled';
  orders[index].cancelledAt = new Date().toISOString();
  writeJSON(ORDERS_FILE, orders);

  res.json({ message: 'Order cancelled successfully.', order: orders[index] });
});

// GET order history (admin only) — all orders with optional filters
app.get('/api/orders/history', requireAdmin, (req, res) => {
  let orders = readJSON(ORDERS_FILE);
  const { status, paymentMethod, from, to, search } = req.query;

  if (status) orders = orders.filter(o => o.status === status);
  if (paymentMethod) orders = orders.filter(o => o.paymentMethod === paymentMethod);
  if (from) orders = orders.filter(o => new Date(o.orderTime) >= new Date(from));
  if (to) {
    const toEnd = new Date(to);
    toEnd.setHours(23, 59, 59, 999);
    orders = orders.filter(o => new Date(o.orderTime) <= toEnd);
  }
  if (search) {
    const q = search.toLowerCase();
    orders = orders.filter(o =>
      (o.id && o.id.toLowerCase().includes(q)) ||
      (o.paymentId && o.paymentId.toLowerCase().includes(q)) ||
      (o.tableName && o.tableName.toLowerCase().includes(q)) ||
      (o.customerName && o.customerName.toLowerCase().includes(q))
    );
  }

  orders.sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
  res.json(orders);
});

// GET order history stats (admin only)
app.get('/api/orders/history-stats', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const totalOrders = orders.length;
  const totalRevenue = orders.filter(o => o.paid).reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const paidCount = orders.filter(o => o.paid).length;
  const unpaidCount = orders.filter(o => !o.paid).length;
  res.json({ totalOrders, totalRevenue, paidCount, unpaidCount });
});

// GET orders by table ID (for customer "My Orders" view)
app.get('/api/orders/table/:tableId', (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const tableId = req.params.tableId;
  const tableOrders = orders
    .filter(o => o.tableId === tableId)
    .sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
  
  // Add cancellation info
  tableOrders.forEach(order => {
    order.canCancel = order.status === 'pending_payment';
  });

  res.json(tableOrders);
});

// DELETE order (admin only)
app.delete('/api/orders/:id', requireAdmin, (req, res) => {
  let orders = readJSON(ORDERS_FILE);
  const index = orders.findIndex(order => order.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  orders.splice(index, 1);
  writeJSON(ORDERS_FILE, orders);
  res.json({ message: 'Order deleted successfully.' });
});

// ──────────────────────────────────────────────
//  REVIEWS API ROUTES
// ──────────────────────────────────────────────

// GET reviews for a specific dish
app.get('/api/reviews/:dishId', (req, res) => {
  const reviews = readJSON(REVIEWS_FILE);
  const dishReviews = reviews.filter(r => r.dishId === req.params.dishId);
  dishReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(dishReviews);
});

// GET all reviews (admin only)
app.get('/api/reviews', requireAdmin, (req, res) => {
  const reviews = readJSON(REVIEWS_FILE);
  reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(reviews);
});

// POST add a review (customer)
app.post('/api/reviews', (req, res) => {
  const reviews = readJSON(REVIEWS_FILE);
  const { dishId, dishName, customerName, rating, comment, tableId } = req.body;

  if (!dishId || !rating) {
    return res.status(400).json({ error: 'Dish ID and rating are required.' });
  }
  if (rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }

  const newReview = {
    id: 'REV-' + Date.now().toString(),
    dishId,
    dishName: dishName || '',
    customerName: customerName || 'Guest',
    rating: parseInt(rating),
    comment: (comment || '').trim(),
    tableId: tableId || '',
    createdAt: new Date().toISOString()
  };

  reviews.push(newReview);
  writeJSON(REVIEWS_FILE, reviews);
  res.status(201).json(newReview);
});

// DELETE a review (admin only)
app.delete('/api/reviews/:id', requireAdmin, (req, res) => {
  let reviews = readJSON(REVIEWS_FILE);
  const index = reviews.findIndex(r => r.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Review not found.' });
  reviews.splice(index, 1);
  writeJSON(REVIEWS_FILE, reviews);
  res.json({ message: 'Review deleted successfully.' });
});

// ──────────────────────────────────────────────
//  UPI PAYMENT CONFIG (dynamic from settings)
// ──────────────────────────────────────────────

// GET UPI config (so frontend knows the UPI ID)
app.get('/api/upi-config', (req, res) => {
  const settings = readSettings();
  res.json({
    merchantName: settings.merchantName,
    upiId: settings.upiId,
    hasCustomQr: !!settings.upiQrImage
  });
});

// GET UPI QR code image for a specific amount
app.get('/api/upi-qr', async (req, res) => {
  const settings = readSettings();
  const { amount, tableId, orderId } = req.query;
  if (!amount) return res.status(400).json({ error: 'Amount is required' });

  const txnNote = `${tableId || 'Order'} - ${settings.merchantName}`;
  const txnRef = orderId || `${tableId || 'ORD'}-${Date.now()}`;

  // Build UPI URI (standard UPI intent format)
  const upiUri = `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(settings.merchantName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(txnNote)}&tr=${encodeURIComponent(txnRef)}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 300,
      margin: 2,
      color: { dark: '#2c3e50', light: '#ffffff' }
    });
    res.json({
      qrDataUrl,
      customQrImage: settings.upiQrImage || null,
      upiUri,
      upiId: settings.upiId,
      amount,
      txnRef
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// ──────────────────────────────────────────────
//  SETTINGS API (Admin configures UPI etc.)
// ──────────────────────────────────────────────

// GET settings
app.get('/api/settings', (req, res) => {
  const settings = readSettings();
  res.json(settings);
});

// PUT update settings (admin only)
app.put('/api/settings', requireAdmin, (req, res) => {
  const current = readSettings();
  const { upiId, merchantName, upiQrImage } = req.body;

  if (upiId !== undefined) current.upiId = upiId.trim();
  if (merchantName !== undefined) current.merchantName = merchantName.trim();
  if (upiQrImage !== undefined) current.upiQrImage = upiQrImage; // base64 string

  writeSettings(current);
  res.json({ message: 'Settings saved successfully.', settings: current });
});

// ──────────────────────────────────────────────
//  PENDING BILLS API
// ──────────────────────────────────────────────

// GET all pending (unpaid) bills grouped by table
app.get('/api/pending-bills', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);

  // Group unpaid orders by table
  const tableMap = {};
  orders.forEach(o => {
    if (o.status === 'cancelled' || o.paid === true) return;
    const tKey = o.tableId || ('legacy-' + o.tableNo);
    const tName = o.tableName || ('Table ' + (o.tableNo || '?'));
    if (!tableMap[tKey]) {
      tableMap[tKey] = {
        tableId: tKey,
        tableName: tName,
        orders: [],
        items: [],
        subtotal: 0,
        customerName: o.customerName || 'Guest'
      };
    }
    tableMap[tKey].orders.push({
      id: o.id,
      status: o.status,
      time: o.orderTime,
      amount: o.totalAmount,
      paymentMethod: o.paymentMethod
    });
    o.items.forEach(item => {
      const existing = tableMap[tKey].items.find(i => i.name === item.name && i.price === item.price);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        tableMap[tKey].items.push({ ...item });
      }
    });
    tableMap[tKey].subtotal += o.totalAmount;
  });

  const pendingBills = Object.values(tableMap).map(tb => {
    const tax = Math.round(tb.subtotal * 0.05);
    return { ...tb, tax, total: tb.subtotal + tax, orderCount: tb.orders.length };
  });

  const grandTotal = pendingBills.reduce((sum, b) => sum + b.total, 0);
  res.json({ pendingBills, totalPending: pendingBills.length, grandTotal });
});

// POST mark a table's bill as paid (admin only)
app.post('/api/pending-bills/table/:tableId/pay', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const tableId = req.params.tableId;
  const { paymentMethod } = req.body;
  const now = new Date().toISOString();

  let count = 0;
  orders.forEach(o => {
    if (o.tableId === tableId && o.status !== 'cancelled' && o.paid !== true) {
      o.paid = true;
      o.paidAt = now;
      o.paymentMethod = paymentMethod || 'cash';
      if (o.status === 'pending_payment') o.status = 'confirmed';
      if (o.status !== 'completed') o.status = 'completed';
      count++;
    }
  });

  if (count === 0) {
    return res.status(400).json({ error: 'No unpaid orders for this table.' });
  }

  writeJSON(ORDERS_FILE, orders);
  res.json({ message: 'Bill marked as paid.', ordersMarked: count });
});

// ──────────────────────────────────────────────
//  BILL / PAYMENT API
// ──────────────────────────────────────────────

// GET bill for a table (aggregates all non-cancelled orders)
app.get('/api/bill/table/:tableId', (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const tableId = req.params.tableId;

  const tableOrders = orders.filter(o => o.tableId === tableId && o.status !== 'cancelled');

  if (tableOrders.length === 0) {
    return res.json({
      tableId,
      orders: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      isPaid: false
    });
  }

  // Check if already paid
  const allPaid = tableOrders.length > 0 && tableOrders.every(o => o.paid === true);

  // Build itemized list
  const allItems = [];
  tableOrders.forEach(o => {
    o.items.forEach(item => {
      const existing = allItems.find(i => i.name === item.name && i.price === item.price);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        allItems.push({ ...item });
      }
    });
  });

  const subtotal = allItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const taxRate = 0.05; // 5% GST
  const tax = Math.round(subtotal * taxRate);
  const total = subtotal + tax;

  res.json({
    tableId,
    orders: tableOrders.map(o => ({ id: o.id, status: o.status, time: o.orderTime, amount: o.totalAmount })),
    items: allItems,
    subtotal,
    tax,
    taxRate: taxRate * 100,
    total,
    isPaid: allPaid,
    paidAt: allPaid ? tableOrders[0].paidAt : null
  });
});

// ──────────────────────────────────────────────
//  TABLE STATUS API (for Table Scanner)
// ──────────────────────────────────────────────

app.get('/api/tables', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const tables = readTables();

  // Build per-table data from orders
  const tableMap = {};
  orders.forEach(o => {
    if (o.status === 'cancelled') return;
    const tId = o.tableId;
    if (!tId) return; // skip legacy orders without tableId
    if (!tableMap[tId]) {
      tableMap[tId] = {
        tableId: tId,
        tableName: o.tableName || tId,
        orders: [],
        activeOrders: 0,
        completedOrders: 0,
        totalRevenue: 0,
        unpaidAmount: 0,
        hasPending: false,
        latestStatus: null,
        latestTime: null,
        customerName: 'Guest'
      };
    }
    const td = tableMap[tId];
    td.orders.push({
      id: o.id,
      status: o.status,
      paid: !!o.paid,
      time: o.orderTime,
      amount: o.totalAmount,
      items: o.items,
      customerName: o.customerName || 'Guest',
      paymentMethod: o.paymentMethod
    });
    td.totalRevenue += o.totalAmount;
    if (o.status === 'completed' && o.paid) {
      td.completedOrders++;
    } else {
      td.activeOrders++;
    }
    if (!o.paid) {
      td.unpaidAmount += o.totalAmount;
      td.hasPending = true;
    }
    if (o.customerName && o.customerName !== 'Guest') td.customerName = o.customerName;
    if (!td.latestTime || new Date(o.orderTime) > new Date(td.latestTime)) {
      td.latestStatus = o.status;
      td.latestTime = o.orderTime;
    }
  });

  const result = [];
  let occupied = 0, free = 0, activeRevenue = 0;

  tables.forEach(tbl => {
    if (tableMap[tbl.id]) {
      const t = tableMap[tbl.id];
      const tax = Math.round(t.unpaidAmount * 0.05);
      const status = t.activeOrders > 0 ? 'active' : (t.hasPending ? 'unpaid' : 'served');
      result.push({
        tableId: tbl.id,
        tableName: tbl.name,
        status,
        activeOrders: t.activeOrders,
        completedOrders: t.completedOrders,
        totalOrders: t.orders.length,
        totalRevenue: t.totalRevenue,
        unpaidAmount: t.unpaidAmount,
        unpaidTotal: t.unpaidAmount + tax,
        tax,
        latestStatus: t.latestStatus,
        latestTime: t.latestTime,
        customerName: t.customerName,
        orders: t.orders.sort((a, b) => new Date(b.time) - new Date(a.time))
      });
      if (t.activeOrders > 0 || t.hasPending) occupied++;
      activeRevenue += t.unpaidAmount;
    } else {
      result.push({
        tableId: tbl.id,
        tableName: tbl.name,
        status: 'free',
        activeOrders: 0,
        completedOrders: 0,
        totalOrders: 0,
        totalRevenue: 0,
        unpaidAmount: 0,
        unpaidTotal: 0,
        tax: 0,
        latestStatus: null,
        latestTime: null,
        customerName: null,
        orders: []
      });
      free++;
    }
  });

  free = tables.length - occupied;

  res.json({
    tables: result,
    totalTables: tables.length,
    occupied,
    free,
    activeRevenue
  });
});

// ──────────────────────────────────────────────
//  DASHBOARD STATS API
// ──────────────────────────────────────────────
app.get('/api/dashboard', requireAdmin, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const menu = readJSON(MENU_FILE);

  // Today's date range
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayOrders = orders.filter(o => new Date(o.orderTime) >= today);

  // Revenue today
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  // Active orders (not completed, not cancelled)
  const activeOrders = orders.filter(o => o.status !== 'completed' && o.status !== 'cancelled');

  // Table-wise breakdown (all orders)
  const tableMap = {};
  orders.forEach(o => {
    const tKey = o.tableId || ('legacy-' + o.tableNo);
    const tName = o.tableName || ('Table ' + (o.tableNo || '?'));
    if (!tableMap[tKey]) {
      tableMap[tKey] = { tableId: tKey, tableName: tName, orders: 0, revenue: 0, activeOrders: 0, latestStatus: null, latestTime: null };
    }
    tableMap[tKey].orders++;
    tableMap[tKey].revenue += o.totalAmount;
    if (o.status !== 'completed') tableMap[tKey].activeOrders++;
    if (!tableMap[tKey].latestTime || new Date(o.orderTime) > new Date(tableMap[tKey].latestTime)) {
      tableMap[tKey].latestStatus = o.status;
      tableMap[tKey].latestTime = o.orderTime;
    }
  });

  // Popular dishes
  const dishCount = {};
  orders.forEach(o => {
    o.items.forEach(item => {
      if (!dishCount[item.name]) dishCount[item.name] = { name: item.name, image: item.image || '🍽️', count: 0, revenue: 0 };
      dishCount[item.name].count += item.quantity;
      dishCount[item.name].revenue += item.price * item.quantity;
    });
  });
  const popularDishes = Object.values(dishCount).sort((a, b) => b.count - a.count).slice(0, 8);

  // Recent 5 orders
  const recentOrders = [...orders].sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime)).slice(0, 5);

  res.json({
    todayRevenue,
    todayOrders: todayOrders.length,
    totalOrders: orders.length,
    activeOrders: activeOrders.length,
    menuItems: menu.length,
    tables: Object.values(tableMap),
    popularDishes,
    recentOrders
  });
});

// ──────────────────────────────────────────────
//  SERVER INFO API (for QR codes)
// ──────────────────────────────────────────────
app.get('/api/server-info', (req, res) => {
  const ip = getLocalIP();
  res.json({
    ip,
    port: PORT,
    localURL: `http://localhost:${PORT}`,
    networkURL: `http://${ip}:${PORT}`
  });
});

// ──────────────────────────────────────────────
//  HTML PAGE ROUTES
// ──────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.get('/menu', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'menu.html'));
});

app.get('/scanner', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'scanner.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'admin.html'));
});

// ──────────────────────────────────────────────
//  START SERVER
// ──────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log('');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║   🍽️  Hotel Ordering System is Running!               ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║   Local:    http://localhost:${PORT}                    ║`);
  console.log(`║   Network:  http://${ip}:${PORT}                       ║`);
  console.log(`║   Admin:    http://localhost:${PORT}/admin               ║`);
  console.log(`║   Login:    admin / admin123                         ║`);
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log('');
});
