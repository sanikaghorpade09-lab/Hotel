/* ══════════════════════════════════════════════════════════
   ADMIN PANEL - JavaScript (with Authentication)
   ══════════════════════════════════════════════════════════ */

let allOrders = [];
let allMenuItems = [];
let allTables = [];
let currentSection = 'dashboard';
let refreshInterval = null;

// ═══════════════════════════════════════════════════════════
//  AUTH HELPERS
// ═══════════════════════════════════════════════════════════

function getToken() { return localStorage.getItem('adminToken'); }
function setToken(t) { localStorage.setItem('adminToken', t); }
function clearToken() { localStorage.removeItem('adminToken'); }

function authHeaders(json = true) {
  const h = {};
  const token = getToken();
  if (token) h['Authorization'] = 'Bearer ' + token;
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

async function authFetch(url, options = {}) {
  if (!options.headers) options.headers = {};
  const token = getToken();
  if (token) options.headers['Authorization'] = 'Bearer ' + token;
  if (options.body && !options.headers['Content-Type']) {
    options.headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, options);
  if (res.status === 401 || res.status === 403) {
    clearToken();
    showLoginOverlay();
    throw new Error('Session expired. Please login again.');
  }
  return res;
}

// ═══════════════════════════════════════════════════════════
//  LOGIN / LOGOUT
// ═══════════════════════════════════════════════════════════

function showLoginOverlay() {
  document.getElementById('loginOverlay').style.display = 'flex';
  document.getElementById('adminSidebar').style.display = 'none';
  document.querySelector('.admin-main').style.display = 'none';
  document.querySelector('.admin-topbar').style.display = 'none';
}

function hideLoginOverlay() {
  document.getElementById('loginOverlay').style.display = 'none';
  document.getElementById('adminSidebar').style.display = '';
  document.querySelector('.admin-main').style.display = '';
  document.querySelector('.admin-topbar').style.display = '';
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginBtn');
  const error = document.getElementById('loginError');

  error.textContent = '';
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    setToken(data.token);
    hideLoginOverlay();
    initAdmin();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Login';
  }
}

async function logout() {
  try {
    await authFetch('/api/admin/logout', { method: 'POST' });
  } catch (e) {}
  clearToken();
  if (refreshInterval) { clearInterval(refreshInterval); refreshInterval = null; }
  showLoginOverlay();
}

// ═══════════════════════════════════════════════════════════
//  INITIALIZATION
// ═══════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', async () => {
  const token = getToken();
  if (!token) { showLoginOverlay(); return; }

  try {
    const res = await fetch('/api/admin/verify', { headers: { 'Authorization': 'Bearer ' + token } });
    if (!res.ok) throw new Error();
    hideLoginOverlay();
    initAdmin();
  } catch (e) {
    clearToken();
    showLoginOverlay();
  }
});

function initAdmin() {
  loadDashboard();
  loadOrders();
  loadMenuItems();

  refreshInterval = setInterval(() => {
    if (currentSection === 'dashboard') loadDashboard();
    if (currentSection === 'orders' || currentSection === 'dashboard') loadOrders();
  }, 10000);
}

// ═══════════════════════════════════════════════════════════
//  NAVIGATION
// ═══════════════════════════════════════════════════════════

function switchSection(section) {
  currentSection = section;

  document.querySelectorAll('.nav-item[data-section]').forEach(item => {
    item.classList.toggle('active', item.dataset.section === section);
  });

  ['dashboard', 'orders', 'menu', 'qrcodes', 'tableManagement', 'tables', 'bills', 'history', 'settings', 'reviews'].forEach(s => {
    const el = document.getElementById(s + 'Section');
    if (el) el.style.display = s === section ? 'block' : 'none';
  });

  const titles = {
    dashboard: 'Dashboard', orders: 'Orders', menu: 'Menu Management',
    qrcodes: 'QR Codes', tableManagement: 'Table Management',
    tables: 'Table Scanner', bills: 'Pending Bills',
    history: 'Order History', settings: 'UPI Settings',
    reviews: 'Customer Reviews'
  };
  document.getElementById('pageTitle').textContent = titles[section] || 'Admin';

  if (section === 'dashboard') loadDashboard();
  if (section === 'orders') loadOrders();
  if (section === 'menu') loadMenuItems();
  if (section === 'tableManagement') loadTableManagement();
  if (section === 'qrcodes') loadQRFromTables();
  if (section === 'tables') loadTableScanner();
  if (section === 'bills') loadPendingBills();
  if (section === 'history') loadHistory();
  if (section === 'settings') loadSettings();
  if (section === 'reviews') loadAdminReviews();

  document.getElementById('adminSidebar').classList.remove('active');
}

function toggleSidebar() {
  document.getElementById('adminSidebar').classList.toggle('active');
}

// ═══════════════════════════════════════════════════════════
//  ORDERS MANAGEMENT
// ═══════════════════════════════════════════════════════════

async function loadOrders() {
  try {
    const res = await authFetch('/api/orders');
    allOrders = await res.json();
    updateOrderStats();
    renderOrders();
  } catch (err) {
    console.error('Failed to load orders:', err);
  }
}

function updateOrderStats() {
  const counts = { pending_payment: 0, confirmed: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0 };
  allOrders.forEach(o => { if (counts[o.status] !== undefined) counts[o.status]++; });

  document.getElementById('statPendingPayment').textContent = counts.pending_payment;
  document.getElementById('statConfirmed').textContent = counts.confirmed;
  document.getElementById('statPreparing').textContent = counts.preparing;
  document.getElementById('statReady').textContent = counts.ready;
  document.getElementById('statCompleted').textContent = counts.completed;
  document.getElementById('pendingBadge').textContent = counts.pending_payment + counts.confirmed + counts.preparing;
}

function formatStatus(status) {
  const map = {
    'pending_payment': 'Awaiting Payment',
    'confirmed': 'Confirmed',
    'preparing': 'Preparing',
    'ready': 'Ready',
    'completed': 'Completed',
    'cancelled': 'Cancelled'
  };
  return map[status] || status;
}

function renderOrders() {
  const filter = document.getElementById('orderFilter').value;
  const list = document.getElementById('ordersList');
  const emptyState = document.getElementById('ordersEmpty');

  let filtered = allOrders;
  if (filter !== 'all') filtered = allOrders.filter(o => o.status === filter);

  if (filtered.length === 0) {
    list.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  list.innerHTML = filtered.map(order => {
    const time = new Date(order.orderTime);
    const timeStr = time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const dateStr = time.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const tableName = order.tableName || ('Table ' + (order.tableNo || '?'));
    const statusActions = getStatusActions(order);

    return `
      <div class="order-card order-card-${order.status}">
        <div class="order-card-header">
          <div>
            <span class="order-id">${order.id}</span>
            <div class="order-meta">
              <span><i class="fas fa-chair"></i> ${tableName}</span>
              <span><i class="fas fa-user"></i> ${order.customerName}</span>
              <span><i class="fas fa-clock"></i> ${timeStr}, ${dateStr}</span>
              ${order.paymentMethod ? `<span><i class="fas fa-wallet"></i> ${order.paymentMethod.toUpperCase()}</span>` : ''}
            </div>
          </div>
          <span class="order-status status-${order.status}">${formatStatus(order.status)}</span>
        </div>
        <div class="order-card-body">
          <ul class="order-items-list">
            ${order.items.map(item => `
              <li>
                <span class="order-item-name">${item.image || '🍽️'} ${item.name}</span>
                <span class="order-item-detail">× ${item.quantity} &nbsp; ₹${item.price * item.quantity}</span>
              </li>
            `).join('')}
          </ul>
          <div class="order-total">
            <span>Total</span>
            <span>₹${order.totalAmount}</span>
          </div>
        </div>
        <div class="order-card-actions">
          ${statusActions}
          <button class="btn btn-sm btn-danger" onclick="deleteOrder('${order.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function getStatusActions(order) {
  switch (order.status) {
    case 'pending_payment':
      return `<button class="btn btn-sm btn-success" onclick="confirmPayment('${order.id}')">
        <i class="fas fa-check-circle"></i> Confirm Payment
      </button>`;
    case 'confirmed':
      return `<button class="btn btn-sm btn-warning" onclick="updateOrderStatus('${order.id}', 'preparing')">
        <i class="fas fa-fire-burner"></i> Start Preparing
      </button>`;
    case 'preparing':
      return `<button class="btn btn-sm btn-info" onclick="updateOrderStatus('${order.id}', 'ready')">
        <i class="fas fa-bell"></i> Mark Ready
      </button>`;
    case 'ready':
      return `<button class="btn btn-sm btn-success" onclick="updateOrderStatus('${order.id}', 'completed')">
        <i class="fas fa-check-double"></i> Complete
      </button>`;
    case 'cancelled':
      return `<span class="cancelled-label"><i class="fas fa-ban"></i> Cancelled</span>`;
    default:
      return '';
  }
}

function filterOrders() { renderOrders(); }

async function confirmPayment(orderId) {
  if (!confirm('Confirm payment received for this order?')) return;
  try {
    await authFetch(`/api/orders/${orderId}/confirm-payment`, { method: 'POST' });
    loadOrders();
  } catch (err) {
    alert('Failed to confirm payment');
    console.error(err);
  }
}

async function updateOrderStatus(orderId, status) {
  try {
    await authFetch(`/api/orders/${orderId}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    loadOrders();
  } catch (err) {
    alert('Failed to update order status');
    console.error(err);
  }
}

async function deleteOrder(orderId) {
  if (!confirm('Delete this order?')) return;
  try {
    await authFetch(`/api/orders/${orderId}`, { method: 'DELETE' });
    loadOrders();
  } catch (err) {
    alert('Failed to delete order');
    console.error(err);
  }
}

// ═══════════════════════════════════════════════════════════
//  TABLE MANAGEMENT (CRUD)
// ═══════════════════════════════════════════════════════════

async function loadTableManagement() {
  try {
    const res = await fetch('/api/tables-list');
    allTables = await res.json();
    renderTableManagement();
  } catch (err) {
    console.error('Failed to load tables:', err);
  }
}

function renderTableManagement() {
  const container = document.getElementById('tableMgmtList');
  if (!container) return;

  if (allTables.length === 0) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-chair"></i><p>No tables yet</p><span>Add your first table above</span></div>';
    return;
  }

  document.getElementById('tableMgmtCount').textContent = allTables.length;

  container.innerHTML = allTables.map(t => `
    <div class="table-mgmt-card" data-id="${t.id}">
      <div class="table-mgmt-info">
        <span class="table-mgmt-name">${t.name}</span>
        <span class="table-mgmt-id">${t.id}</span>
      </div>
      <div class="table-mgmt-actions">
        <button class="btn btn-sm btn-info" onclick="editTable('${t.id}', '${t.name.replace(/'/g, "\\'")}')">
          <i class="fas fa-edit"></i>
        </button>
        <button class="btn btn-sm btn-danger" onclick="deleteTable('${t.id}')">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('');
}

async function addTable() {
  const input = document.getElementById('newTableName');
  const name = input.value.trim();
  if (!name) { alert('Please enter a table name'); return; }

  try {
    await authFetch('/api/tables-manage', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    input.value = '';
    loadTableManagement();
  } catch (err) {
    alert('Failed to add table');
    console.error(err);
  }
}

async function editTable(id, currentName) {
  const newName = prompt('Enter new name for table:', currentName);
  if (!newName || newName.trim() === currentName) return;

  try {
    await authFetch(`/api/tables-manage/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: newName.trim() })
    });
    loadTableManagement();
  } catch (err) {
    alert('Failed to rename table');
    console.error(err);
  }
}

async function deleteTable(id) {
  if (!confirm('Delete this table? This cannot be undone.')) return;

  try {
    await authFetch(`/api/tables-manage/${id}`, { method: 'DELETE' });
    loadTableManagement();
  } catch (err) {
    alert('Failed to delete table');
    console.error(err);
  }
}

// ═══════════════════════════════════════════════════════════
//  MENU MANAGEMENT
// ═══════════════════════════════════════════════════════════

async function loadMenuItems() {
  try {
    const res = await fetch('/api/menu');
    allMenuItems = await res.json();
    renderMenuTable();
  } catch (err) {
    console.error('Failed to load menu:', err);
  }
}

function renderMenuTable() {
  const tbody = document.getElementById('menuTableBody');
  const emptyState = document.getElementById('menuEmpty');

  if (allMenuItems.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    document.querySelector('.table-container').style.display = 'none';
    return;
  }

  emptyState.style.display = 'none';
  document.querySelector('.table-container').style.display = 'block';

  tbody.innerHTML = allMenuItems.map(item => `
    <tr>
      <td>
        <div class="dish-cell">
          <span class="dish-cell-emoji">${item.image || '🍽️'}</span>
          <div>
            <div class="dish-cell-name">${item.name}</div>
            <div class="dish-cell-desc">${item.description}</div>
          </div>
        </div>
      </td>
      <td>${item.category}</td>
      <td><strong>₹${item.price}</strong></td>
      <td>
        <span class="${item.available ? 'badge-available' : 'badge-unavailable'}">
          ${item.available ? 'Available' : 'Unavailable'}
        </span>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn btn-sm btn-${item.available ? 'warning' : 'success'}" 
                  onclick="toggleAvailability('${item.id}', ${!item.available})"
                  title="${item.available ? 'Mark Unavailable' : 'Mark Available'}">
            <i class="fas fa-${item.available ? 'eye-slash' : 'eye'}"></i>
          </button>
          <button class="btn btn-sm btn-info" onclick="editMenuItem('${item.id}')" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-sm btn-danger" onclick="deleteMenuItem('${item.id}')" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function openMenuModal(itemId = null) {
  const modal = document.getElementById('menuModal');
  const title = document.getElementById('menuModalTitle');
  const form = document.getElementById('menuForm');

  form.reset();
  document.getElementById('editItemId').value = '';

  if (itemId) {
    const item = allMenuItems.find(m => m.id === itemId);
    if (!item) return;
    title.innerHTML = '<i class="fas fa-edit"></i> Edit Dish';
    document.getElementById('editItemId').value = item.id;
    document.getElementById('dishName').value = item.name;
    document.getElementById('dishCategory').value = item.category;
    document.getElementById('dishPrice').value = item.price;
    document.getElementById('dishDescription').value = item.description;
    document.getElementById('dishEmoji').value = item.image;
  } else {
    title.innerHTML = '<i class="fas fa-plus-circle"></i> Add New Dish';
  }

  modal.style.display = 'flex';
}

function closeMenuModal() { document.getElementById('menuModal').style.display = 'none'; }
function editMenuItem(itemId) { openMenuModal(itemId); }

async function saveMenuItem(event) {
  event.preventDefault();
  const itemId = document.getElementById('editItemId').value;
  const data = {
    name: document.getElementById('dishName').value.trim(),
    category: document.getElementById('dishCategory').value,
    price: document.getElementById('dishPrice').value,
    description: document.getElementById('dishDescription').value.trim(),
    image: document.getElementById('dishEmoji').value.trim()
  };

  const btn = document.getElementById('menuFormBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

  try {
    let res;
    if (itemId) {
      res = await authFetch(`/api/menu/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      res = await authFetch('/api/menu', { method: 'POST', body: JSON.stringify(data) });
    }
    if (res && res.status === 409) {
      const errData = await res.json();
      alert(errData.error || `Dish "${data.name}" already exists in the menu.`);
      return;
    }
    if (res && !res.ok) {
      const errData = await res.json();
      alert(errData.error || 'Failed to save dish.');
      return;
    }
    closeMenuModal();
    loadMenuItems();
  } catch (err) {
    alert('Failed to save dish.');
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-save"></i> Save Dish';
  }
}

async function toggleAvailability(itemId, available) {
  try {
    await authFetch(`/api/menu/${itemId}`, { method: 'PUT', body: JSON.stringify({ available }) });
    loadMenuItems();
  } catch (err) { alert('Failed to update item'); }
}

async function deleteMenuItem(itemId) {
  if (!confirm('Delete this dish?')) return;
  try {
    await authFetch(`/api/menu/${itemId}`, { method: 'DELETE' });
    loadMenuItems();
  } catch (err) { alert('Failed to delete dish'); }
}

// ═══════════════════════════════════════════════════════════
//  QR CODE GENERATION (from persistent tables)
// ═══════════════════════════════════════════════════════════

async function loadQRFromTables() {
  try {
    const res = await fetch('/api/tables-list');
    const tables = await res.json();
    if (tables.length > 0) generateQRForTables(tables);
  } catch (e) {}
}

async function generateQRCodes() {
  try {
    const res = await fetch('/api/tables-list');
    const tables = await res.json();
    if (tables.length === 0) {
      alert('No tables found. Add tables in Table Management first.');
      return;
    }
    generateQRForTables(tables);
  } catch (e) {
    alert('Failed to load tables');
  }
}

async function generateQRForTables(tables) {
  const grid = document.getElementById('qrGrid');

  let baseURL = window.location.origin;
  try {
    const infoRes = await fetch('/api/server-info');
    const info = await infoRes.json();
    baseURL = info.networkURL;
    const urlInfoEl = document.getElementById('networkUrlInfo');
    if (urlInfoEl) urlInfoEl.textContent = `QR codes use: ${baseURL}`;
  } catch (e) {}

  grid.innerHTML = '';

  for (let idx = 0; idx < tables.length; idx++) {
    const t = tables[idx];
    const url = `${baseURL}/menu?table=${t.id}`;
    const card = document.createElement('div');
    card.className = 'qr-card';

    const qrContainer = document.createElement('div');
    qrContainer.className = 'qr-canvas-wrap';
    card.appendChild(qrContainer);

    // Use qrcodejs library (creates canvas/img inside the container)
    try {
      new QRCode(qrContainer, {
        text: url,
        width: 200,
        height: 200,
        colorDark: '#2c3e50',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (e) {
      console.error('QR generation failed for', t.name, e);
      qrContainer.innerHTML = '<div class="qr-placeholder">QR Error</div>';
    }

    const info = document.createElement('div');
    info.innerHTML = `
      <div class="qr-table-label">${t.name}</div>
      <div class="qr-table-url">${url}</div>
      <div class="qr-actions">
        <button class="btn btn-sm btn-primary" onclick="downloadQR(this, '${t.name.replace(/'/g, "\\'")}')">
          <i class="fas fa-download"></i> Save
        </button>
      </div>
    `;
    card.appendChild(info);
    grid.appendChild(card);
  }
}

function downloadQR(btnEl, name) {
  const card = btnEl.closest('.qr-card');
  // qrcodejs creates both canvas and img - prefer canvas for download
  const canvas = card.querySelector('canvas');
  const img = card.querySelector('.qr-canvas-wrap img');
  const link = document.createElement('a');
  link.download = `${name.replace(/\s+/g, '-')}-qr.png`;
  if (canvas) {
    link.href = canvas.toDataURL('image/png');
  } else if (img) {
    link.href = img.src;
  } else {
    return;
  }
  link.click();
}

function printQRCodes() { window.print(); }

// ═══════════════════════════════════════════════════════════
//  OWNER DASHBOARD
// ═══════════════════════════════════════════════════════════

async function loadDashboard() {
  try {
    const res = await authFetch('/api/dashboard');
    const data = await res.json();
    renderDashboard(data);
  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

function renderDashboard(data) {
  const now = new Date();
  document.getElementById('dashDate').textContent = now.toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  document.getElementById('dashRevenue').textContent = '₹' + data.todayRevenue.toLocaleString('en-IN');
  document.getElementById('dashTotalOrders').textContent = data.todayOrders;
  document.getElementById('dashActiveOrders').textContent = data.activeOrders;
  document.getElementById('dashMenuItems').textContent = data.menuItems;

  renderTableMap(data.tables);
  renderRecentOrders(data.recentOrders);
  renderPopularDishes(data.popularDishes);
}

function renderTableMap(tables) {
  const container = document.getElementById('dashTableMap');
  if (!tables || tables.length === 0) {
    container.innerHTML = '<p class="text-muted">No orders from any table yet</p>';
    return;
  }

  let html = '<div class="table-grid">';
  tables.forEach(t => {
    const label = t.tableName || t.tableId || '?';
    if (t.activeOrders > 0) {
      html += `
        <div class="table-tile has-active">
          <span class="table-tile-number">${label}</span>
          <span class="table-tile-status">${formatStatus(t.latestStatus)}</span>
          <span class="table-tile-info">${t.activeOrders} active | ₹${t.revenue}</span>
        </div>`;
    } else {
      html += `
        <div class="table-tile occupied">
          <span class="table-tile-number">${label}</span>
          <span class="table-tile-status">Served</span>
          <span class="table-tile-info">${t.orders} orders | ₹${t.revenue}</span>
        </div>`;
    }
  });
  html += '</div>';
  container.innerHTML = html;
}

function renderRecentOrders(orders) {
  const container = document.getElementById('dashRecentOrders');
  if (!orders || orders.length === 0) {
    container.innerHTML = '<p class="text-muted">No orders yet.</p>';
    return;
  }

  container.innerHTML = orders.map(order => {
    const time = new Date(order.orderTime);
    const timeStr = time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const itemNames = order.items.map(i => i.name).join(', ');
    const tableName = order.tableName || ('T-' + (order.tableNo || '?'));

    return `
      <div class="recent-order-item">
        <div class="recent-order-table">${tableName}</div>
        <div class="recent-order-info">
          <div class="recent-order-items-text" title="${itemNames}">${itemNames}</div>
          <div class="recent-order-meta">
            <span><i class="fas fa-user"></i> ${order.customerName}</span>
            <span><i class="fas fa-clock"></i> ${timeStr}</span>
          </div>
        </div>
        <div style="text-align: right;">
          <div class="recent-order-amount">₹${order.totalAmount}</div>
          <span class="recent-order-status status-${order.status}">${formatStatus(order.status)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderPopularDishes(dishes) {
  const container = document.getElementById('dashPopularDishes');
  if (!dishes || dishes.length === 0) {
    container.innerHTML = '<p class="text-muted">No orders yet.</p>';
    return;
  }

  container.innerHTML = '<div class="popular-dishes-grid">' + dishes.map((dish, idx) => `
    <div class="popular-dish-card">
      <span class="popular-dish-rank">${idx + 1}</span>
      <span class="popular-dish-emoji">${dish.image}</span>
      <div class="popular-dish-info">
        <div class="popular-dish-name">${dish.name}</div>
        <div class="popular-dish-meta">${dish.count} ordered | ₹${dish.revenue}</div>
      </div>
    </div>
  `).join('') + '</div>';
}

// ═══════════════════════════════════════════════════════════
//  PENDING BILLS
// ═══════════════════════════════════════════════════════════

async function loadPendingBills() {
  try {
    const res = await authFetch('/api/pending-bills');
    const data = await res.json();
    renderPendingBills(data);
  } catch (err) {
    console.error('Failed to load pending bills:', err);
  }
}

function renderPendingBills(data) {
  const list = document.getElementById('pendingBillsList');
  const empty = document.getElementById('billsEmpty');

  document.getElementById('statPendingBills').textContent = data.totalPending;
  document.getElementById('statPendingAmount').textContent = '₹' + data.grandTotal.toLocaleString('en-IN');
  document.getElementById('billsGrandTotal').innerHTML = `<i class="fas fa-indian-rupee-sign"></i> Grand Total: <strong>₹${data.grandTotal.toLocaleString('en-IN')}</strong>`;
  document.getElementById('pendingBillsBadge').textContent = data.totalPending;

  if (data.pendingBills.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';

  list.innerHTML = data.pendingBills.map(bill => {
    const itemsList = bill.items.map(item => `
      <div class="pb-item-row">
        <span>${item.image || '🍽️'} ${item.name}</span>
        <span>× ${item.quantity}</span>
        <span>₹${item.price * item.quantity}</span>
      </div>
    `).join('');

    const ordersList = bill.orders.map(o => {
      const time = new Date(o.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      return `<span class="pb-order-chip status-${o.status}" title="${o.id}">${time} - ₹${o.amount} (${formatStatus(o.status)})</span>`;
    }).join('');

    const tableLabel = bill.tableName || bill.tableId || '?';

    return `
      <div class="pending-bill-card">
        <div class="pb-header">
          <div class="pb-table-info">
            <span class="pb-table-badge">${tableLabel}</span>
            <span class="pb-customer"><i class="fas fa-user"></i> ${bill.customerName}</span>
            <span class="pb-order-count">${bill.orderCount} order(s)</span>
          </div>
          <div class="pb-total">₹${bill.total}</div>
        </div>
        <div class="pb-items">${itemsList}</div>
        <div class="pb-totals">
          <div class="pb-totals-row"><span>Subtotal</span><span>₹${bill.subtotal}</span></div>
          <div class="pb-totals-row pb-tax"><span>GST (5%)</span><span>₹${bill.tax}</span></div>
          <div class="pb-totals-row pb-grand"><span>Total</span><span>₹${bill.total}</span></div>
        </div>
        <div class="pb-orders">${ordersList}</div>
        <div class="pb-actions">
          <button class="btn btn-success" onclick="markBillPaid('${bill.tableId}', 'cash')">
            <i class="fas fa-money-bill-wave"></i> Paid (Cash)
          </button>
          <button class="btn" style="background:#5f259f;color:white;" onclick="markBillPaid('${bill.tableId}', 'upi')">
            <i class="fas fa-mobile-screen-button"></i> Paid (UPI)
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function markBillPaid(tableId, method) {
  if (!confirm(`Mark bill as paid via ${method.toUpperCase()}?`)) return;
  try {
    const res = await authFetch(`/api/pending-bills/table/${tableId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod: method })
    });
    const data = await res.json();
    if (!res.ok) { alert(data.error || 'Failed'); return; }
    loadPendingBills();
    loadOrders();
  } catch (err) {
    alert('Failed to update bill.');
    console.error(err);
  }
}

// ═══════════════════════════════════════════════════════════
//  UPI SETTINGS
// ═══════════════════════════════════════════════════════════

let currentSettings = {};

async function loadSettings() {
  try {
    const res = await fetch('/api/settings');
    currentSettings = await res.json();
    renderSettings(currentSettings);
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
}

function renderSettings(settings) {
  document.getElementById('settingsUpiId').value = settings.upiId || '';
  document.getElementById('settingsMerchantName').value = settings.merchantName || '';
  document.getElementById('settingsCurrentUpi').innerHTML = `<i class="fas fa-circle-check"></i> Current: <strong>${settings.upiId || 'Not set'}</strong>`;
  document.getElementById('previewUpiId').textContent = settings.upiId || 'Not set';
  document.getElementById('previewMerchant').textContent = settings.merchantName || 'Hotel Delights';

  const preview = document.getElementById('qrUploadPreview');
  const placeholder = document.getElementById('qrUploadPlaceholder');
  const removeBtn = document.getElementById('removeQrBtn');
  const previewQr = document.getElementById('settingsPreviewQr');

  if (settings.upiQrImage) {
    preview.src = settings.upiQrImage;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
    removeBtn.style.display = 'inline-flex';
    previewQr.src = settings.upiQrImage;
  } else {
    preview.style.display = 'none';
    placeholder.style.display = 'flex';
    removeBtn.style.display = 'none';
    generatePreviewQr(settings.upiId, settings.merchantName);
  }

  setupUploadArea();
}

function setupUploadArea() {
  const area = document.getElementById('qrUploadArea');
  const input = document.getElementById('qrFileInput');
  area.onclick = () => input.click();
  area.ondragover = (e) => { e.preventDefault(); area.classList.add('drag-over'); };
  area.ondragleave = () => area.classList.remove('drag-over');
  area.ondrop = (e) => {
    e.preventDefault(); area.classList.remove('drag-over');
    if (e.dataTransfer.files.length) handleQrFile(e.dataTransfer.files[0]);
  };
}

function handleQrUpload(event) { const file = event.target.files[0]; if (file) handleQrFile(file); }

function handleQrFile(file) {
  if (file.size > 2 * 1024 * 1024) { alert('File too large. Max 2MB.'); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    const base64 = e.target.result;
    document.getElementById('qrUploadPreview').src = base64;
    document.getElementById('qrUploadPreview').style.display = 'block';
    document.getElementById('qrUploadPlaceholder').style.display = 'none';
    document.getElementById('removeQrBtn').style.display = 'inline-flex';
    document.getElementById('settingsPreviewQr').src = base64;
    currentSettings.upiQrImage = base64;
  };
  reader.readAsDataURL(file);
}

function removeCustomQr() {
  currentSettings.upiQrImage = '';
  document.getElementById('qrUploadPreview').style.display = 'none';
  document.getElementById('qrUploadPlaceholder').style.display = 'flex';
  document.getElementById('removeQrBtn').style.display = 'none';
  generatePreviewQr(
    document.getElementById('settingsUpiId').value || currentSettings.upiId,
    document.getElementById('settingsMerchantName').value || currentSettings.merchantName
  );
}

async function generatePreviewQr(upiId, merchantName) {
  if (!upiId || typeof QRCode === 'undefined') return;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchantName || 'Hotel')}&cu=INR`;
  try {
    const url = await QRCode.toDataURL(upiUri, { width: 200, margin: 2, color: { dark: '#2c3e50', light: '#ffffff' } });
    document.getElementById('settingsPreviewQr').src = url;
  } catch (e) {}
}

async function saveSettings() {
  const btn = document.getElementById('saveSettingsBtn');
  const status = document.getElementById('settingsSaveStatus');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  status.textContent = '';

  const data = {
    upiId: document.getElementById('settingsUpiId').value.trim(),
    merchantName: document.getElementById('settingsMerchantName').value.trim(),
    upiQrImage: currentSettings.upiQrImage || ''
  };

  if (!data.upiId) {
    alert('Enter a UPI ID.');
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-save"></i> Save Settings';
    return;
  }

  try {
    const res = await authFetch('/api/settings', { method: 'PUT', body: JSON.stringify(data) });
    const result = await res.json();
    if (!res.ok) {
      alert(result.error || 'Failed to save.');
    } else {
      status.innerHTML = '<i class="fas fa-check-circle" style="color:#27ae60;"></i> Saved!';
      currentSettings = result.settings || data;
      renderSettings(currentSettings);
      setTimeout(() => { status.textContent = ''; }, 3000);
    }
  } catch (err) {
    alert('Failed to save.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-save"></i> Save Settings';
  }
}

// Live preview updates
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    const upiInput = document.getElementById('settingsUpiId');
    const nameInput = document.getElementById('settingsMerchantName');
    if (upiInput) upiInput.addEventListener('input', () => {
      document.getElementById('previewUpiId').textContent = upiInput.value || 'Not set';
    });
    if (nameInput) nameInput.addEventListener('input', () => {
      document.getElementById('previewMerchant').textContent = nameInput.value || 'Hotel Delights';
    });
  }, 500);
});

// ═══════════════════════════════════════════════════════════
//  TABLE SCANNER
// ═══════════════════════════════════════════════════════════

let tableData = [];
let tsScanning = false;
let tsStream = null;

async function loadTableScanner() {
  try {
    const res = await authFetch('/api/tables');
    const data = await res.json();
    tableData = data.tables;
    renderTableScanner(data);
  } catch (err) {
    console.error('Failed to load tables:', err);
  }
}

function renderTableScanner(data) {
  document.getElementById('statTotalTables').textContent = data.totalTables;
  document.getElementById('statOccupiedTables').textContent = data.occupied;
  document.getElementById('statFreeTables').textContent = data.free;
  document.getElementById('statTableRevenue').textContent = '₹' + data.activeRevenue.toLocaleString('en-IN');

  const grid = document.getElementById('tablesScannerGrid');

  if (!data.tables || data.tables.length === 0) {
    grid.innerHTML = '<div class="empty-state"><i class="fas fa-chair"></i><p>No tables</p><span>Add tables in Table Management</span></div>';
    return;
  }

  grid.innerHTML = data.tables.map(t => {
    let statusClass = 'ts-free', statusIcon = 'fa-couch', statusText = 'Free', statusColor = '';
    if (t.status === 'active') {
      statusClass = 'ts-active'; statusIcon = 'fa-fire';
      statusText = `${t.activeOrders} Active`; statusColor = 'ts-badge-active';
    } else if (t.status === 'unpaid') {
      statusClass = 'ts-unpaid'; statusIcon = 'fa-clock';
      statusText = 'Unpaid'; statusColor = 'ts-badge-unpaid';
    } else if (t.status === 'served') {
      statusClass = 'ts-served'; statusIcon = 'fa-check-circle';
      statusText = 'Served'; statusColor = 'ts-badge-served';
    }

    const lastTime = t.latestTime
      ? new Date(t.latestTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      : '';

    return `
      <div class="ts-card ${statusClass}" onclick="openTableDetail('${t.tableId}')">
        <div class="ts-card-header">
          <span class="ts-table-num">${t.tableName}</span>
          <span class="ts-badge ${statusColor}"><i class="fas ${statusIcon}"></i> ${statusText}</span>
        </div>
        <div class="ts-card-body">
          ${t.status === 'free' ? `
            <div class="ts-empty-icon"><i class="fas fa-chair"></i></div>
            <p class="ts-empty-text">No orders</p>
          ` : `
            <div class="ts-info-row">
              <span><i class="fas fa-user"></i> ${t.customerName}</span>
              ${lastTime ? `<span><i class="fas fa-clock"></i> ${lastTime}</span>` : ''}
            </div>
            <div class="ts-info-row">
              <span><i class="fas fa-receipt"></i> ${t.totalOrders} order(s)</span>
              <span class="ts-amount">₹${t.totalRevenue}</span>
            </div>
            ${t.unpaidAmount > 0 ? `
              <div class="ts-unpaid-bar"><span>Unpaid: ₹${t.unpaidTotal}</span></div>
            ` : ''}
          `}
        </div>
        <div class="ts-card-footer">
          <button class="btn btn-sm btn-outline" onclick="event.stopPropagation(); openTableDetail('${t.tableId}')">
            <i class="fas fa-eye"></i> View
          </button>
          ${t.unpaidAmount > 0 ? `
            <button class="btn btn-sm btn-success" onclick="event.stopPropagation(); quickPayTable('${t.tableId}')">
              <i class="fas fa-check"></i> Pay
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function openTableDetail(tableId) {
  const t = tableData.find(x => x.tableId === tableId);
  if (!t) return;

  const modal = document.getElementById('tableDetailModal');
  const title = document.getElementById('tableDetailTitle');
  const body = document.getElementById('tableDetailBody');

  title.innerHTML = `<i class="fas fa-chair"></i> ${t.tableName}`;

  if (t.status === 'free') {
    body.innerHTML = `
      <div class="td-empty">
        <i class="fas fa-chair"></i>
        <h3>${t.tableName} is Free</h3>
        <p>No active orders.</p>
      </div>
    `;
    modal.style.display = 'flex';
    return;
  }

  const ordersList = t.orders.map(o => {
    const time = new Date(o.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const itemsText = o.items.map(i => `${i.image || '🍽️'} ${i.name} × ${i.quantity}`).join(', ');
    return `
      <div class="td-order ${o.paid ? 'td-order-paid' : ''}">
        <div class="td-order-header">
          <span class="td-order-id">${o.id}</span>
          <span class="td-order-status status-${o.status}">${formatStatus(o.status)}</span>
          ${o.paid ? '<span class="td-paid-badge"><i class="fas fa-check-circle"></i> PAID</span>' : ''}
        </div>
        <div class="td-order-items">${itemsText}</div>
        <div class="td-order-footer">
          <span><i class="fas fa-clock"></i> ${time}</span>
          <span class="td-order-amount">₹${o.amount}</span>
        </div>
      </div>
    `;
  }).join('');

  body.innerHTML = `
    <div class="td-summary">
      <div class="td-summary-card">
        <i class="fas fa-user"></i>
        <div><strong>${t.customerName}</strong><small>Customer</small></div>
      </div>
      <div class="td-summary-card">
        <i class="fas fa-receipt"></i>
        <div><strong>${t.totalOrders}</strong><small>Orders</small></div>
      </div>
      <div class="td-summary-card">
        <i class="fas fa-indian-rupee-sign"></i>
        <div><strong>₹${t.totalRevenue}</strong><small>Revenue</small></div>
      </div>
      <div class="td-summary-card ${t.unpaidAmount > 0 ? 'td-unpaid' : 'td-all-paid'}">
        <i class="fas ${t.unpaidAmount > 0 ? 'fa-clock' : 'fa-check-circle'}"></i>
        <div>
          <strong>${t.unpaidAmount > 0 ? '₹' + t.unpaidTotal : 'All Paid'}</strong>
          <small>${t.unpaidAmount > 0 ? 'Unpaid' : 'Payment'}</small>
        </div>
      </div>
    </div>

    <h3 class="td-section-title"><i class="fas fa-list"></i> Orders</h3>
    <div class="td-orders-list">${ordersList}</div>

    ${t.unpaidAmount > 0 ? `
      <div class="td-pay-actions">
        <h4><i class="fas fa-cash-register"></i> Collect Payment — ₹${t.unpaidTotal}</h4>
        <div class="td-pay-buttons">
          <button class="btn btn-success btn-lg" onclick="quickPayTable('${t.tableId}'); closeTableDetail();">
            <i class="fas fa-money-bill-wave"></i> Cash
          </button>
          <button class="btn btn-lg" style="background:#5f259f;color:white;" onclick="quickPayTableMethod('${t.tableId}', 'upi'); closeTableDetail();">
            <i class="fas fa-mobile-screen-button"></i> UPI
          </button>
        </div>
      </div>
    ` : ''}
  `;

  modal.style.display = 'flex';
}

function closeTableDetail() {
  document.getElementById('tableDetailModal').style.display = 'none';
}

async function quickPayTable(tableId) {
  if (!confirm('Mark bill as PAID (Cash)?')) return;
  await quickPayTableMethod(tableId, 'cash');
}

async function quickPayTableMethod(tableId, method) {
  try {
    const res = await authFetch(`/api/pending-bills/table/${tableId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod: method })
    });
    const data = await res.json();
    if (!res.ok) { alert(data.error || 'Failed'); return; }
    loadTableScanner();
  } catch (err) {
    alert('Failed to process payment.');
    console.error(err);
  }
}

// ─── QR Scanner in Admin ───

function openTableQrScanner() {
  document.getElementById('tableQrScannerModal').style.display = 'flex';
  startAdminScanner();
}

function closeTableQrScanner() {
  tsScanning = false;
  if (tsStream) {
    tsStream.getTracks().forEach(t => t.stop());
    tsStream = null;
  }
  document.getElementById('tableQrScannerModal').style.display = 'none';
}

async function startAdminScanner() {
  const video = document.getElementById('tsScannerVideo');
  const canvas = document.getElementById('tsScannerCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const statusEl = document.getElementById('tsScannerStatus');

  statusEl.textContent = 'Starting camera...';
  statusEl.className = 'ts-scanner-status';

  try {
    tsStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 640 } }
    });

    video.srcObject = tsStream;
    await video.play();

    statusEl.textContent = 'Scanning... point at table QR code';
    statusEl.className = 'ts-scanner-status ts-scanning';
    tsScanning = true;

    function scanFrame() {
      if (!tsScanning || !video || video.readyState !== video.HAVE_ENOUGH_DATA) {
        if (tsScanning) requestAnimationFrame(scanFrame);
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });

      if (code && code.data) {
        const match = code.data.match(/\/menu\?table=([^&]+)/);
        if (match) {
          tsScanning = false;
          const scannedId = decodeURIComponent(match[1]);
          statusEl.textContent = `Table detected: ${scannedId}`;
          statusEl.className = 'ts-scanner-status ts-success';

          if (tsStream) {
            tsStream.getTracks().forEach(t => t.stop());
            tsStream = null;
          }

          setTimeout(() => {
            closeTableQrScanner();
            openTableDetail(scannedId);
          }, 800);
          return;
        } else {
          statusEl.textContent = 'QR found but not a valid table code.';
          statusEl.className = 'ts-scanner-status ts-error';
        }
      }

      requestAnimationFrame(scanFrame);
    }

    requestAnimationFrame(scanFrame);

  } catch (err) {
    console.error('Camera error:', err);
    statusEl.textContent = 'Camera not available. Use the table grid instead.';
    statusEl.className = 'ts-scanner-status ts-error';
  }
}

// ═══════════════════════════════════════════════════════════
//  ORDER HISTORY
// ═══════════════════════════════════════════════════════════

let historyOrders = [];

async function loadHistory() {
  try {
    const [ordersRes, statsRes] = await Promise.all([
      authFetch('/api/orders/history'),
      authFetch('/api/orders/history-stats')
    ]);
    historyOrders = await ordersRes.json();
    const stats = await statsRes.json();

    document.getElementById('histTotalOrders').textContent = stats.totalOrders;
    document.getElementById('histTotalRevenue').textContent = '₹' + stats.totalRevenue.toLocaleString('en-IN');
    document.getElementById('histPaidCount').textContent = stats.paidCount;
    document.getElementById('histUnpaidCount').textContent = stats.unpaidCount;

    renderHistory();
  } catch (err) {
    console.error('Failed to load history:', err);
    document.getElementById('historyList').innerHTML =
      '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><h3>Failed to load history</h3></div>';
  }
}

function renderHistory() {
  const container = document.getElementById('historyList');
  const searchVal = (document.getElementById('histSearch').value || '').toLowerCase();
  const statusVal = document.getElementById('histStatusFilter').value;
  const paymentVal = document.getElementById('histPaymentFilter').value;
  const fromVal = document.getElementById('histDateFrom').value;
  const toVal = document.getElementById('histDateTo').value;

  let filtered = historyOrders;

  if (searchVal) {
    filtered = filtered.filter(o =>
      (o.id && o.id.toLowerCase().includes(searchVal)) ||
      (o.paymentId && o.paymentId.toLowerCase().includes(searchVal)) ||
      (o.tableName && o.tableName.toLowerCase().includes(searchVal)) ||
      (o.customerName && o.customerName.toLowerCase().includes(searchVal))
    );
  }
  if (statusVal) filtered = filtered.filter(o => o.status === statusVal);
  if (paymentVal) filtered = filtered.filter(o => o.paymentMethod === paymentVal);
  if (fromVal) filtered = filtered.filter(o => new Date(o.orderTime) >= new Date(fromVal));
  if (toVal) {
    const toEnd = new Date(toVal);
    toEnd.setHours(23, 59, 59, 999);
    filtered = filtered.filter(o => new Date(o.orderTime) <= toEnd);
  }

  // Result info
  const infoEl = document.getElementById('histResultInfo');
  if (filtered.length !== historyOrders.length) {
    infoEl.textContent = `Showing ${filtered.length} of ${historyOrders.length} orders`;
  } else {
    infoEl.textContent = `${filtered.length} orders`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-inbox"></i>
        <h3>No orders found</h3>
        <p>Try adjusting your filters</p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(order => {
    const time = new Date(order.orderTime).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    const paidTime = order.paidAt ? new Date(order.paidAt).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }) : null;
    const statusLabel = histFormatStatus(order.status);
    const payLabel = order.paymentMethod === 'upi' ? 'UPI' : order.paymentMethod === 'cash' ? 'Cash' : (order.paymentMethod || '—');
    const itemsSummary = (order.items || []).map(i => `${i.name} ×${i.quantity}`).join(', ');

    return `
      <div class="history-card history-card-${order.status}">
        <div class="hist-row-top">
          <div class="hist-order-id">
            <span class="hist-id">${order.id}</span>
            <span class="order-status status-${order.status}">${statusLabel}</span>
          </div>
          <div class="hist-time"><i class="fas fa-clock"></i> ${time}</div>
        </div>
        <div class="hist-row-details">
          <div class="hist-detail">
            <i class="fas fa-chair"></i>
            <span>${order.tableName || order.tableId || 'Table ' + (order.tableNo || '?')}</span>
          </div>
          <div class="hist-detail">
            <i class="fas fa-user"></i>
            <span>${order.customerName || 'Guest'}</span>
          </div>
          <div class="hist-detail">
            <i class="fas fa-credit-card"></i>
            <span>${payLabel}</span>
          </div>
          <div class="hist-detail hist-amount">
            <i class="fas fa-indian-rupee-sign"></i>
            <strong>₹${(order.totalAmount || 0).toLocaleString('en-IN')}</strong>
          </div>
        </div>
        <div class="hist-row-items">
          <i class="fas fa-utensils"></i> ${itemsSummary || 'No items'}
        </div>
        ${order.paymentId ? `
        <div class="hist-row-payment">
          <span class="hist-payment-label"><i class="fas fa-hashtag"></i> Payment ID:</span>
          <span class="hist-payment-id">${order.paymentId}</span>
          ${paidTime ? `<span class="hist-paid-time"><i class="fas fa-check-circle"></i> Paid ${paidTime}</span>` : ''}
        </div>` : ''}
      </div>`;
  }).join('');
}

function histFormatStatus(status) {
  const map = {
    pending_payment: 'Awaiting Payment',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready: 'Ready',
    completed: 'Completed',
    cancelled: 'Cancelled'
  };
  return map[status] || status;
}

function exportHistory() {
  const searchVal = (document.getElementById('histSearch').value || '').toLowerCase();
  const statusVal = document.getElementById('histStatusFilter').value;
  const paymentVal = document.getElementById('histPaymentFilter').value;
  const fromVal = document.getElementById('histDateFrom').value;
  const toVal = document.getElementById('histDateTo').value;

  let filtered = historyOrders;
  if (searchVal) filtered = filtered.filter(o =>
    (o.id && o.id.toLowerCase().includes(searchVal)) ||
    (o.paymentId && o.paymentId.toLowerCase().includes(searchVal)) ||
    (o.tableName && o.tableName.toLowerCase().includes(searchVal)) ||
    (o.customerName && o.customerName.toLowerCase().includes(searchVal))
  );
  if (statusVal) filtered = filtered.filter(o => o.status === statusVal);
  if (paymentVal) filtered = filtered.filter(o => o.paymentMethod === paymentVal);
  if (fromVal) filtered = filtered.filter(o => new Date(o.orderTime) >= new Date(fromVal));
  if (toVal) {
    const toEnd = new Date(toVal); toEnd.setHours(23, 59, 59, 999);
    filtered = filtered.filter(o => new Date(o.orderTime) <= toEnd);
  }

  // CSV export
  const headers = ['Order ID', 'Payment ID', 'Table', 'Customer', 'Items', 'Total (₹)', 'Payment Method', 'Status', 'Order Time', 'Paid At'];
  const rows = filtered.map(o => [
    o.id,
    o.paymentId || '',
    o.tableName || o.tableId || '',
    o.customerName || 'Guest',
    (o.items || []).map(i => `${i.name} x${i.quantity}`).join('; '),
    o.totalAmount || 0,
    o.paymentMethod || '',
    o.status,
    o.orderTime || '',
    o.paidAt || ''
  ]);

  let csv = headers.join(',') + '\n';
  rows.forEach(row => {
    csv += row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `order-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ═══════════════════════════════════════════════════════════
//  CUSTOMER REVIEWS (Admin View)
// ═══════════════════════════════════════════════════════════

let allReviews = [];

async function loadAdminReviews() {
  try {
    const res = await authFetch('/api/reviews');
    allReviews = await res.json();
    populateDishFilter();
    updateReviewStats();
    filterAdminReviews();
  } catch (err) {
    console.error('Failed to load reviews:', err);
  }
}

function populateDishFilter() {
  const select = document.getElementById('reviewDishFilter');
  const dishes = [...new Set(allReviews.map(r => r.dishName).filter(Boolean))];
  let html = '<option value="all">All Dishes</option>';
  dishes.forEach(d => {
    html += `<option value="${d}">${d}</option>`;
  });
  select.innerHTML = html;
}

function updateReviewStats() {
  document.getElementById('statTotalReviews').textContent = allReviews.length;

  if (allReviews.length > 0) {
    const avg = (allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length).toFixed(1);
    document.getElementById('statAvgRating').textContent = avg + ' ★';
  } else {
    document.getElementById('statAvgRating').textContent = '0';
  }

  document.getElementById('statPositiveReviews').textContent = allReviews.filter(r => r.rating >= 4).length;
  document.getElementById('statNegativeReviews').textContent = allReviews.filter(r => r.rating <= 2).length;
}

function filterAdminReviews() {
  const dishFilter = document.getElementById('reviewDishFilter').value;
  const ratingFilter = document.getElementById('reviewRatingFilter').value;

  let filtered = [...allReviews];
  if (dishFilter !== 'all') filtered = filtered.filter(r => r.dishName === dishFilter);
  if (ratingFilter !== 'all') filtered = filtered.filter(r => r.rating === parseInt(ratingFilter));

  renderAdminReviews(filtered);
}

function renderAdminReviews(reviews) {
  const container = document.getElementById('adminReviewsList');
  const empty = document.getElementById('reviewsEmpty');

  if (reviews.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';

  container.innerHTML = reviews.map(r => {
    const time = new Date(r.createdAt).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    const starsHtml = adminRenderStars(r.rating);

    return `
      <div class="admin-review-card">
        <div class="admin-review-top">
          <div class="admin-review-dish">
            <strong>${r.dishName || 'Unknown Dish'}</strong>
            <span class="admin-review-stars">${starsHtml}</span>
          </div>
          <div class="admin-review-meta">
            <span class="admin-review-time"><i class="fas fa-clock"></i> ${time}</span>
            <button class="btn-delete-review" onclick="deleteReview('${r.id}')" title="Delete review">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
        <div class="admin-review-body">
          <span class="admin-review-author"><i class="fas fa-user-circle"></i> ${r.customerName || 'Guest'}</span>
          ${r.tableId ? `<span class="admin-review-table"><i class="fas fa-chair"></i> ${r.tableId}</span>` : ''}
        </div>
        ${r.comment ? `<p class="admin-review-comment">${escapeAdminHtml(r.comment)}</p>` : '<p class="admin-review-comment admin-review-no-comment"><em>No comment</em></p>'}
      </div>
    `;
  }).join('');
}

function adminRenderStars(rating) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += i <= rating
      ? '<i class="fas fa-star" style="color:#f39c12;"></i>'
      : '<i class="far fa-star" style="color:#ddd;"></i>';
  }
  return html;
}

function escapeAdminHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function deleteReview(reviewId) {
  if (!confirm('Delete this review?')) return;
  try {
    await authFetch(`/api/reviews/${reviewId}`, { method: 'DELETE' });
    loadAdminReviews();
  } catch (err) {
    alert('Failed to delete review.');
    console.error(err);
  }
}
