// Netlify Serverless Function — All API routes for Hotel Delights
// Uses in-memory storage (resets on cold start — suitable for demo/portfolio)

const crypto = require('crypto');

// ──────────────────────────────────────────────
//  IN-MEMORY DATA STORE (loaded from bundled JSON)
// ──────────────────────────────────────────────
let menuData, ordersData, tablesData, settingsData;

try {
  menuData = require('../../database/menu.json');
} catch { menuData = []; }

try {
  ordersData = require('../../database/orders.json');
} catch { ordersData = []; }

try {
  tablesData = require('../../database/tables.json');
} catch { tablesData = []; }

try {
  settingsData = require('../../database/settings.json');
} catch {
  settingsData = {
    upiId: 'sanikaghorpade09@okhdfcbank',
    merchantName: 'Hotel Delights',
    upiQrImage: ''
  };
}

// Deep clone to avoid mutation of require cache between invocations
let menu = JSON.parse(JSON.stringify(menuData));
let orders = JSON.parse(JSON.stringify(ordersData));
let tables = JSON.parse(JSON.stringify(tablesData));
let settings = JSON.parse(JSON.stringify(settingsData));

// ──────────────────────────────────────────────
//  AUTH
// ──────────────────────────────────────────────
const ADMIN_CREDENTIALS = { username: 'admin', password: 'admin123' };
const adminTokens = new Set();

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function getToken(headers) {
  const auth = headers.authorization || headers.Authorization || '';
  if (auth.startsWith('Bearer ')) return auth.split(' ')[1];
  return null;
}

function isAdmin(headers) {
  const token = getToken(headers);
  return token && adminTokens.has(token);
}

// ──────────────────────────────────────────────
//  HELPERS
// ──────────────────────────────────────────────
function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
    },
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  try {
    return JSON.parse(event.body || '{}');
  } catch {
    return {};
  }
}

// ──────────────────────────────────────────────
//  ROUTE HANDLER
// ──────────────────────────────────────────────
exports.handler = async (event) => {
  const method = event.httpMethod;
  const path = event.path.replace('/.netlify/functions/api', '').replace('/api', '') || '/';
  const segments = path.split('/').filter(Boolean);

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    return json(200, {});
  }

  // ─── AUTH ROUTES ───
  if (segments[0] === 'admin') {
    if (segments[1] === 'login' && method === 'POST') {
      const { username, password } = parseBody(event);
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        const token = generateToken();
        adminTokens.add(token);
        return json(200, { token, message: 'Login successful.' });
      }
      return json(401, { error: 'Invalid username or password.' });
    }

    if (segments[1] === 'verify' && method === 'GET') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      return json(200, { valid: true });
    }

    if (segments[1] === 'logout' && method === 'POST') {
      const token = getToken(event.headers);
      if (token) adminTokens.delete(token);
      return json(200, { message: 'Logged out.' });
    }
  }

  // ─── MENU ROUTES ───
  if (segments[0] === 'menu') {
    if (method === 'GET' && segments.length === 1) {
      return json(200, menu);
    }

    if (method === 'POST' && segments.length === 1) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const { name, category, price, description, image } = parseBody(event);
      if (!name || !category || !price) return json(400, { error: 'Name, category, and price are required.' });
      const newItem = {
        id: Date.now().toString(),
        name, category,
        price: parseFloat(price),
        description: description || '',
        image: image || '',
        available: true,
        createdAt: new Date().toISOString()
      };
      menu.push(newItem);
      return json(201, newItem);
    }

    if (method === 'PUT' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = menu.findIndex(item => item.id === segments[1]);
      if (index === -1) return json(404, { error: 'Menu item not found.' });
      const { name, category, price, description, image, available } = parseBody(event);
      menu[index] = {
        ...menu[index],
        ...(name !== undefined && { name }),
        ...(category !== undefined && { category }),
        ...(price !== undefined && { price: parseFloat(price) }),
        ...(description !== undefined && { description }),
        ...(image !== undefined && { image }),
        ...(available !== undefined && { available })
      };
      return json(200, menu[index]);
    }

    if (method === 'DELETE' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = menu.findIndex(item => item.id === segments[1]);
      if (index === -1) return json(404, { error: 'Menu item not found.' });
      menu.splice(index, 1);
      return json(200, { message: 'Item deleted successfully.' });
    }
  }

  // ─── TABLE ROUTES ───
  if (segments[0] === 'tables-list') {
    return json(200, tables.map(t => ({ id: t.id, name: t.name })));
  }

  if (segments[0] === 'tables-manage') {
    if (method === 'POST') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const { name } = parseBody(event);
      if (!name || !name.trim()) return json(400, { error: 'Table name is required.' });
      const newTable = { id: 'tbl-' + Date.now().toString(), name: name.trim(), createdAt: new Date().toISOString() };
      tables.push(newTable);
      return json(201, newTable);
    }
    if (method === 'PUT' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = tables.findIndex(t => t.id === segments[1]);
      if (index === -1) return json(404, { error: 'Table not found.' });
      const { name } = parseBody(event);
      if (name !== undefined) tables[index].name = name.trim();
      return json(200, tables[index]);
    }
    if (method === 'DELETE' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = tables.findIndex(t => t.id === segments[1]);
      if (index === -1) return json(404, { error: 'Table not found.' });
      tables.splice(index, 1);
      return json(200, { message: 'Table deleted.' });
    }
  }

  if (segments[0] === 'tables' && method === 'GET') {
    if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
    const tableMap = {};
    orders.forEach(o => {
      if (o.status === 'cancelled') return;
      const tId = o.tableId;
      if (!tId) return;
      if (!tableMap[tId]) {
        tableMap[tId] = { tableId: tId, tableName: o.tableName || tId, orders: [], activeOrders: 0, completedOrders: 0, totalRevenue: 0, unpaidAmount: 0, hasPending: false, latestStatus: null, latestTime: null, customerName: 'Guest' };
      }
      const td = tableMap[tId];
      td.orders.push({ id: o.id, status: o.status, paid: !!o.paid, time: o.orderTime, amount: o.totalAmount, items: o.items, customerName: o.customerName || 'Guest', paymentMethod: o.paymentMethod });
      td.totalRevenue += o.totalAmount;
      if (o.status === 'completed' && o.paid) { td.completedOrders++; } else { td.activeOrders++; }
      if (!o.paid) { td.unpaidAmount += o.totalAmount; td.hasPending = true; }
      if (o.customerName && o.customerName !== 'Guest') td.customerName = o.customerName;
      if (!td.latestTime || new Date(o.orderTime) > new Date(td.latestTime)) { td.latestStatus = o.status; td.latestTime = o.orderTime; }
    });
    const result = [];
    let occupied = 0, free = 0, activeRevenue = 0;
    tables.forEach(tbl => {
      if (tableMap[tbl.id]) {
        const t = tableMap[tbl.id];
        const tax = Math.round(t.unpaidAmount * 0.05);
        const status = t.activeOrders > 0 ? 'active' : (t.hasPending ? 'unpaid' : 'served');
        result.push({ tableId: tbl.id, tableName: tbl.name, status, activeOrders: t.activeOrders, completedOrders: t.completedOrders, totalOrders: t.orders.length, totalRevenue: t.totalRevenue, unpaidAmount: t.unpaidAmount, unpaidTotal: t.unpaidAmount + tax, tax, latestStatus: t.latestStatus, latestTime: t.latestTime, customerName: t.customerName, orders: t.orders.sort((a, b) => new Date(b.time) - new Date(a.time)) });
        if (t.activeOrders > 0 || t.hasPending) occupied++;
        activeRevenue += t.unpaidAmount;
      } else {
        result.push({ tableId: tbl.id, tableName: tbl.name, status: 'free', activeOrders: 0, completedOrders: 0, totalOrders: 0, totalRevenue: 0, unpaidAmount: 0, unpaidTotal: 0, tax: 0, latestStatus: null, latestTime: null, customerName: null, orders: [] });
        free++;
      }
    });
    free = tables.length - occupied;
    return json(200, { tables: result, totalTables: tables.length, occupied, free, activeRevenue });
  }

  // ─── ORDER ROUTES ───
  if (segments[0] === 'orders') {
    // GET /api/orders/history
    if (segments[1] === 'history' && method === 'GET') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      let filtered = [...orders];
      const qs = event.queryStringParameters || {};
      if (qs.status) filtered = filtered.filter(o => o.status === qs.status);
      if (qs.paymentMethod) filtered = filtered.filter(o => o.paymentMethod === qs.paymentMethod);
      if (qs.from) filtered = filtered.filter(o => new Date(o.orderTime) >= new Date(qs.from));
      if (qs.to) { const toEnd = new Date(qs.to); toEnd.setHours(23, 59, 59, 999); filtered = filtered.filter(o => new Date(o.orderTime) <= toEnd); }
      if (qs.search) { const q = qs.search.toLowerCase(); filtered = filtered.filter(o => (o.id && o.id.toLowerCase().includes(q)) || (o.paymentId && o.paymentId.toLowerCase().includes(q)) || (o.tableName && o.tableName.toLowerCase().includes(q)) || (o.customerName && o.customerName.toLowerCase().includes(q))); }
      filtered.sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
      return json(200, filtered);
    }

    // GET /api/orders/history-stats
    if (segments[1] === 'history-stats' && method === 'GET') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const totalOrders = orders.length;
      const totalRevenue = orders.filter(o => o.paid).reduce((sum, o) => sum + (o.totalAmount || 0), 0);
      const paidCount = orders.filter(o => o.paid).length;
      const unpaidCount = orders.filter(o => !o.paid).length;
      return json(200, { totalOrders, totalRevenue, paidCount, unpaidCount });
    }

    // GET /api/orders/table/:tableId
    if (segments[1] === 'table' && segments[2] && method === 'GET') {
      const tableId = segments[2];
      const tableOrders = orders.filter(o => o.tableId === tableId).sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
      tableOrders.forEach(order => { order.canCancel = order.status === 'pending_payment'; });
      return json(200, tableOrders);
    }

    // POST /api/orders/:id/confirm-payment
    if (segments[2] === 'confirm-payment' && method === 'POST') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = orders.findIndex(order => order.id === segments[1]);
      if (index === -1) return json(404, { error: 'Order not found.' });
      const order = orders[index];
      if (order.status !== 'pending_payment') return json(400, { error: 'Order is not awaiting payment.' });
      const { paymentMethod } = parseBody(event);
      orders[index].status = 'confirmed';
      orders[index].paid = true;
      orders[index].paidAt = new Date().toISOString();
      orders[index].paymentId = 'PAY-' + Date.now();
      if (paymentMethod) orders[index].paymentMethod = paymentMethod;
      return json(200, { message: 'Payment confirmed. Order is now active.', order: orders[index] });
    }

    // POST /api/orders/:id/cancel
    if (segments[2] === 'cancel' && method === 'POST') {
      const index = orders.findIndex(order => order.id === segments[1]);
      if (index === -1) return json(404, { error: 'Order not found.' });
      const order = orders[index];
      if (order.status === 'cancelled') return json(400, { error: 'Order is already cancelled.' });
      if (order.status !== 'pending_payment') return json(400, { error: 'Cannot cancel — payment already confirmed by admin.' });
      orders[index].status = 'cancelled';
      orders[index].cancelledAt = new Date().toISOString();
      return json(200, { message: 'Order cancelled successfully.', order: orders[index] });
    }

    // GET /api/orders
    if (method === 'GET' && segments.length === 1) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const sorted = [...orders].sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));
      return json(200, sorted);
    }

    // POST /api/orders
    if (method === 'POST' && segments.length === 1) {
      const { tableId, items, customerName, paymentMethod } = parseBody(event);
      if (!tableId || !items || items.length === 0) return json(400, { error: 'Table ID and at least one item are required.' });
      const table = tables.find(t => t.id === tableId);
      if (!table) return json(400, { error: 'Invalid table. Please scan a valid QR code.' });
      const totalAmount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const newOrder = {
        id: 'ORD-' + Date.now().toString(),
        tableId, tableName: table.name,
        customerName: customerName || 'Guest',
        items, totalAmount,
        status: 'pending_payment',
        paymentMethod: paymentMethod || 'upi',
        orderTime: new Date().toISOString()
      };
      orders.push(newOrder);
      return json(201, newOrder);
    }

    // PUT /api/orders/:id
    if (method === 'PUT' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = orders.findIndex(order => order.id === segments[1]);
      if (index === -1) return json(404, { error: 'Order not found.' });
      const { status } = parseBody(event);
      if (status) orders[index].status = status;
      return json(200, orders[index]);
    }

    // DELETE /api/orders/:id
    if (method === 'DELETE' && segments.length === 2) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const index = orders.findIndex(order => order.id === segments[1]);
      if (index === -1) return json(404, { error: 'Order not found.' });
      orders.splice(index, 1);
      return json(200, { message: 'Order deleted successfully.' });
    }
  }

  // ─── UPI CONFIG ───
  if (segments[0] === 'upi-config' && method === 'GET') {
    return json(200, { merchantName: settings.merchantName, upiId: settings.upiId, hasCustomQr: !!settings.upiQrImage });
  }

  // ─── UPI QR (simplified — no qrcode lib on serverless) ───
  if (segments[0] === 'upi-qr' && method === 'GET') {
    const qs = event.queryStringParameters || {};
    const amount = qs.amount;
    if (!amount) return json(400, { error: 'Amount is required' });
    const txnNote = `${qs.tableId || 'Order'} - ${settings.merchantName}`;
    const txnRef = qs.orderId || `${qs.tableId || 'ORD'}-${Date.now()}`;
    const upiUri = `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(settings.merchantName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(txnNote)}&tr=${encodeURIComponent(txnRef)}`;
    return json(200, {
      qrDataUrl: null,
      customQrImage: settings.upiQrImage || null,
      upiUri,
      upiId: settings.upiId,
      amount,
      txnRef
    });
  }

  // ─── SETTINGS ───
  if (segments[0] === 'settings') {
    if (method === 'GET') {
      return json(200, settings);
    }
    if (method === 'PUT') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const { upiId, merchantName, upiQrImage } = parseBody(event);
      if (upiId !== undefined) settings.upiId = upiId.trim();
      if (merchantName !== undefined) settings.merchantName = merchantName.trim();
      if (upiQrImage !== undefined) settings.upiQrImage = upiQrImage;
      return json(200, { message: 'Settings saved successfully.', settings });
    }
  }

  // ─── PENDING BILLS ───
  if (segments[0] === 'pending-bills') {
    if (method === 'GET' && segments.length === 1) {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const tableMap = {};
      orders.forEach(o => {
        if (o.status === 'cancelled' || o.paid === true) return;
        const tKey = o.tableId || ('legacy-' + o.tableNo);
        const tName = o.tableName || ('Table ' + (o.tableNo || '?'));
        if (!tableMap[tKey]) { tableMap[tKey] = { tableId: tKey, tableName: tName, orders: [], items: [], subtotal: 0, customerName: o.customerName || 'Guest' }; }
        tableMap[tKey].orders.push({ id: o.id, status: o.status, time: o.orderTime, amount: o.totalAmount, paymentMethod: o.paymentMethod });
        o.items.forEach(item => { const existing = tableMap[tKey].items.find(i => i.name === item.name && i.price === item.price); if (existing) { existing.quantity += item.quantity; } else { tableMap[tKey].items.push({ ...item }); } });
        tableMap[tKey].subtotal += o.totalAmount;
      });
      const pendingBills = Object.values(tableMap).map(tb => { const tax = Math.round(tb.subtotal * 0.05); return { ...tb, tax, total: tb.subtotal + tax, orderCount: tb.orders.length }; });
      const grandTotal = pendingBills.reduce((sum, b) => sum + b.total, 0);
      return json(200, { pendingBills, totalPending: pendingBills.length, grandTotal });
    }

    // POST /api/pending-bills/table/:tableId/pay
    if (segments[1] === 'table' && segments[3] === 'pay' && method === 'POST') {
      if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
      const tableId = segments[2];
      const { paymentMethod } = parseBody(event);
      const now = new Date().toISOString();
      let count = 0;
      orders.forEach(o => {
        if (o.tableId === tableId && o.status !== 'cancelled' && o.paid !== true) {
          o.paid = true; o.paidAt = now; o.paymentMethod = paymentMethod || 'cash';
          if (o.status === 'pending_payment') o.status = 'confirmed';
          if (o.status !== 'completed') o.status = 'completed';
          count++;
        }
      });
      if (count === 0) return json(400, { error: 'No unpaid orders for this table.' });
      return json(200, { message: 'Bill marked as paid.', ordersMarked: count });
    }
  }

  // ─── BILL ───
  if (segments[0] === 'bill' && segments[1] === 'table' && segments[2] && method === 'GET') {
    const tableId = segments[2];
    const tableOrders = orders.filter(o => o.tableId === tableId && o.status !== 'cancelled');
    if (tableOrders.length === 0) return json(200, { tableId, orders: [], subtotal: 0, tax: 0, total: 0, isPaid: false });
    const allPaid = tableOrders.every(o => o.paid === true);
    const allItems = [];
    tableOrders.forEach(o => { o.items.forEach(item => { const existing = allItems.find(i => i.name === item.name && i.price === item.price); if (existing) { existing.quantity += item.quantity; } else { allItems.push({ ...item }); } }); });
    const subtotal = allItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const taxRate = 0.05;
    const tax = Math.round(subtotal * taxRate);
    const total = subtotal + tax;
    return json(200, { tableId, orders: tableOrders.map(o => ({ id: o.id, status: o.status, time: o.orderTime, amount: o.totalAmount })), items: allItems, subtotal, tax, taxRate: taxRate * 100, total, isPaid: allPaid, paidAt: allPaid ? tableOrders[0].paidAt : null });
  }

  // ─── DASHBOARD ───
  if (segments[0] === 'dashboard' && method === 'GET') {
    if (!isAdmin(event.headers)) return json(401, { error: 'Authentication required.' });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const todayOrders = orders.filter(o => new Date(o.orderTime) >= today);
    const todayRevenue = todayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const activeOrders = orders.filter(o => o.status !== 'completed' && o.status !== 'cancelled');
    const dishCount = {};
    orders.forEach(o => { o.items.forEach(item => { if (!dishCount[item.name]) dishCount[item.name] = { name: item.name, image: item.image || '🍽️', count: 0, revenue: 0 }; dishCount[item.name].count += item.quantity; dishCount[item.name].revenue += item.price * item.quantity; }); });
    const popularDishes = Object.values(dishCount).sort((a, b) => b.count - a.count).slice(0, 8);
    const recentOrders = [...orders].sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime)).slice(0, 5);
    return json(200, { todayRevenue, todayOrders: todayOrders.length, totalOrders: orders.length, activeOrders: activeOrders.length, menuItems: menu.length, tables: [], popularDishes, recentOrders });
  }

  // ─── SERVER INFO ───
  if (segments[0] === 'server-info' && method === 'GET') {
    return json(200, { ip: 'netlify', port: 443, localURL: 'https://hotelbuddy.netlify.app', networkURL: 'https://hotelbuddy.netlify.app' });
  }

  // ─── 404 ───
  return json(404, { error: 'Route not found: ' + method + ' ' + path });
};
