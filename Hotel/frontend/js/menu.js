/* ══════════════════════════════════════════════════════════
   MENU PAGE - Customer Ordering JavaScript (tableId flow)
   ══════════════════════════════════════════════════════════ */

let menuItems = [];
let cart = [];
let currentCategory = 'all';
let myOrdersTimer = null;
let currentTableId = null;
let currentTableName = '';

// ─── Get Table ID from URL ───
function getTableId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('table') || null;
}

// ─── Initialize ───
document.addEventListener('DOMContentLoaded', async () => {
  currentTableId = getTableId();

  if (!currentTableId) {
    document.getElementById('tableNumber').textContent = 'Invalid';
    showError('Please scan the QR code on your table to open the menu.');
    return;
  }

  // Validate table against server
  try {
    const res = await fetch('/api/tables-list');
    const tables = await res.json();
    const table = tables.find(t => t.id === currentTableId);
    if (!table) {
      document.getElementById('tableNumber').textContent = 'Unknown';
      showError('This table is not recognized. Please scan a valid QR code.');
      return;
    }
    currentTableName = table.name;
    document.getElementById('tableNumber').textContent = table.name;
  } catch (e) {
    // If validation fails, still allow ordering
    document.getElementById('tableNumber').textContent = currentTableId;
  }

  loadMenu();
});

function showError(msg) {
  const grid = document.getElementById('menuGrid');
  grid.innerHTML = `<div class="menu-error"><i class="fas fa-exclamation-triangle"></i><p>${msg}</p></div>`;
}

// ─── Load Menu from API ───
async function loadMenu() {
  try {
    const res = await fetch('/api/menu');
    menuItems = await res.json();
    menuItems = menuItems.filter(item => item.available);
    buildCategoryTabs();
    renderMenu();
  } catch (err) {
    console.error('Failed to load menu:', err);
  }
}

// ─── Build Category Tabs ───
function buildCategoryTabs() {
  const categories = [...new Set(menuItems.map(item => item.category))];
  const container = document.getElementById('categoryTabs');

  const icons = {
    'Starters': 'fa-pepper-hot', 'Main Course': 'fa-bowl-food', 'Breads': 'fa-bread-slice',
    'Rice': 'fa-bowl-rice', 'Desserts': 'fa-ice-cream', 'Beverages': 'fa-mug-hot',
    'Soups': 'fa-mug-saucer', 'Salads': 'fa-leaf'
  };

  let html = `<button class="cat-tab active" data-category="all" onclick="setCategory('all')">
    <i class="fas fa-th-large"></i> All
  </button>`;

  categories.forEach(cat => {
    html += `<button class="cat-tab" data-category="${cat}" onclick="setCategory('${cat}')">
      <i class="fas ${icons[cat] || 'fa-utensils'}"></i> ${cat}
    </button>`;
  });

  container.innerHTML = html;
}

// ─── Set Category Filter ───
function setCategory(category) {
  currentCategory = category;
  document.querySelectorAll('.cat-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.category === category);
  });
  renderMenu();
}

// ─── Render Menu Grid ───
function renderMenu() {
  const searchText = (document.getElementById('searchInput').value || '').toLowerCase();
  const grid = document.getElementById('menuGrid');
  const emptyState = document.getElementById('emptyState');

  let filtered = menuItems.filter(item => {
    const matchCategory = currentCategory === 'all' || item.category === currentCategory;
    const matchSearch = item.name.toLowerCase().includes(searchText) ||
                        item.description.toLowerCase().includes(searchText);
    return matchCategory && matchSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  grid.innerHTML = filtered.map(item => {
    const cartItem = cart.find(c => c.id === item.id);
    const qty = cartItem ? cartItem.quantity : 0;

    return `
      <div class="menu-card" data-id="${item.id}">
        <div class="menu-card-top">
          <span class="dish-emoji">${item.image || '🍽️'}</span>
          <span class="dish-price">₹${item.price}</span>
        </div>
        <h3 class="dish-name">${item.name}</h3>
        <p class="dish-desc">${item.description}</p>
        <span class="dish-category">${item.category}</span>
        <div class="menu-card-actions">
          <div class="qty-control">
            <button class="qty-btn" onclick="changeQty('${item.id}', -1)">−</button>
            <span class="qty-value" id="qty-${item.id}">${qty}</span>
            <button class="qty-btn" onclick="changeQty('${item.id}', 1)">+</button>
          </div>
          <button class="btn-add-cart ${qty > 0 ? 'added' : ''}" id="addBtn-${item.id}" onclick="addToCart('${item.id}')">
            <i class="fas ${qty > 0 ? 'fa-check' : 'fa-cart-plus'}"></i>
            ${qty > 0 ? 'Added' : 'Add'}
          </button>
        </div>
        <button class="btn-review" onclick="openReviewModal('${item.id}', '${item.name.replace(/'/g, "\\'")}')">
          <i class="fas fa-star"></i> Reviews
        </button>
      </div>
    `;
  }).join('');
}

function filterMenu() { renderMenu(); }

// ─── Cart Logic ───
function changeQty(itemId, delta) {
  const qtyEl = document.getElementById(`qty-${itemId}`);
  let newQty = Math.max(0, parseInt(qtyEl.textContent) + delta);
  qtyEl.textContent = newQty;

  const cartIndex = cart.findIndex(c => c.id === itemId);
  if (newQty === 0 && cartIndex !== -1) {
    cart.splice(cartIndex, 1);
  } else if (newQty > 0 && cartIndex !== -1) {
    cart[cartIndex].quantity = newQty;
  }

  updateCartUI();
  updateAddButton(itemId, newQty);
}

function addToCart(itemId) {
  const qtyEl = document.getElementById(`qty-${itemId}`);
  let qty = parseInt(qtyEl.textContent);
  if (qty === 0) qty = 1;
  qtyEl.textContent = qty;

  const item = menuItems.find(m => m.id === itemId);
  const cartIndex = cart.findIndex(c => c.id === itemId);

  if (cartIndex !== -1) {
    cart[cartIndex].quantity = qty;
  } else {
    cart.push({
      id: item.id, name: item.name, price: item.price,
      image: item.image || '🍽️', quantity: qty
    });
  }

  updateCartUI();
  updateAddButton(itemId, qty);
}

function updateAddButton(itemId, qty) {
  const btn = document.getElementById(`addBtn-${itemId}`);
  if (!btn) return;
  if (qty > 0) {
    btn.classList.add('added');
    btn.innerHTML = '<i class="fas fa-check"></i> Added';
  } else {
    btn.classList.remove('added');
    btn.innerHTML = '<i class="fas fa-cart-plus"></i> Add';
  }
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  document.getElementById('cartCount').textContent = totalItems;

  const cartEmpty = document.getElementById('cartEmpty');
  const cartItems = document.getElementById('cartItems');
  const cartFooter = document.getElementById('cartFooter');

  if (cart.length === 0) {
    cartEmpty.style.display = 'block';
    cartItems.innerHTML = '';
    cartFooter.style.display = 'none';
    return;
  }

  cartEmpty.style.display = 'none';
  cartFooter.style.display = 'block';
  document.getElementById('cartTotal').textContent = `₹${totalPrice}`;

  cartItems.innerHTML = cart.map(item => `
    <div class="cart-item">
      <span class="cart-item-emoji">${item.image}</span>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">₹${item.price} × ${item.quantity} = ₹${item.price * item.quantity}</div>
      </div>
      <div class="cart-item-qty">
        <button class="cart-qty-btn" onclick="updateCartItem('${item.id}', -1)">−</button>
        <span>${item.quantity}</span>
        <button class="cart-qty-btn" onclick="updateCartItem('${item.id}', 1)">+</button>
      </div>
      <button class="cart-item-remove" onclick="removeCartItem('${item.id}')">
        <i class="fas fa-trash"></i>
      </button>
    </div>
  `).join('');
}

function updateCartItem(itemId, delta) {
  const index = cart.findIndex(c => c.id === itemId);
  if (index === -1) return;
  cart[index].quantity += delta;
  if (cart[index].quantity <= 0) cart.splice(index, 1);

  const qtyEl = document.getElementById(`qty-${itemId}`);
  const cartItem = cart.find(c => c.id === itemId);
  if (qtyEl) qtyEl.textContent = cartItem ? cartItem.quantity : 0;
  updateAddButton(itemId, cartItem ? cartItem.quantity : 0);
  updateCartUI();
}

function removeCartItem(itemId) {
  cart = cart.filter(c => c.id !== itemId);
  const qtyEl = document.getElementById(`qty-${itemId}`);
  if (qtyEl) qtyEl.textContent = '0';
  updateAddButton(itemId, 0);
  updateCartUI();
}

function toggleCart() {
  document.getElementById('cartSidebar').classList.toggle('active');
  document.getElementById('cartOverlay').classList.toggle('active');
}

// ─── Place Order (sends tableId, shows thank you screen) ───
async function placeOrder() {
  if (cart.length === 0) { alert('Your cart is empty!'); return; }
  if (!currentTableId) { alert('Invalid table. Please scan QR code.'); return; }

  const customerName = document.getElementById('customerName').value.trim();
  const paymentMethodEl = document.querySelector('input[name="payMethod"]:checked');

  const orderData = {
    tableId: currentTableId,
    customerName: customerName || 'Guest',
    paymentMethod: paymentMethodEl ? paymentMethodEl.value : 'cash',
    items: cart.map(item => ({
      name: item.name, price: item.price, quantity: item.quantity, image: item.image
    }))
  };

  const btn = document.getElementById('placeOrderBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Placing Order...';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to place order');
    }

    const order = await res.json();

    // Show thank you screen with payment info
    showThankYou(order);

    // Reset cart
    cart = [];
    updateCartUI();
    toggleCart();
    renderMenu();

  } catch (err) {
    alert(err.message || 'Failed to place order. Please try again.');
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-check-circle"></i> Place Order';
  }
}

// ─── Thank You / Payment Screen ───
async function showThankYou(order) {
  const screen = document.getElementById('thankYouScreen');

  // Order summary
  let itemsHtml = order.items.map(i => `
    <div class="ty-item">
      <span>${i.image || '🍽️'} ${i.name} × ${i.quantity}</span>
      <span>₹${i.price * i.quantity}</span>
    </div>
  `).join('');

  document.getElementById('tyOrderId').textContent = order.id;
  document.getElementById('tyOrderItems').innerHTML = itemsHtml;
  document.getElementById('tyOrderTotal').textContent = `₹${order.totalAmount}`;

  // Load UPI payment info
  try {
    const res = await fetch(`/api/upi-qr?amount=${order.totalAmount}&tableId=${currentTableId}&orderId=${order.id}`);
    const data = await res.json();

    document.getElementById('tyUpiQr').src = data.qrDataUrl;
    document.getElementById('tyUpiId').textContent = data.upiId;
    document.getElementById('tyPayAmount').textContent = `₹${order.totalAmount}`;

    // Deep links for UPI apps
    document.getElementById('tyGpayLink').href = data.upiUri;
    document.getElementById('tyPhonepeLink').href = data.upiUri;
  } catch (e) {
    console.error('Failed to load UPI info:', e);
  }

  screen.style.display = 'flex';
}

function closeThankYou() {
  document.getElementById('thankYouScreen').style.display = 'none';
}

function copyTyUpiId() {
  const upiId = document.getElementById('tyUpiId').textContent;
  navigator.clipboard.writeText(upiId).then(() => {
    const btn = document.querySelector('.ty-copy-btn');
    btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
    setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy"></i> Copy'; }, 2000);
  }).catch(() => {
    const input = document.createElement('input');
    input.value = upiId;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
  });
}

// ─── My Orders Panel ───
function toggleMyOrders() {
  const panel = document.getElementById('myOrdersPanel');
  const overlay = document.getElementById('myOrdersOverlay');
  const isActive = panel.classList.contains('active');

  panel.classList.toggle('active');
  overlay.classList.toggle('active');

  if (!isActive) {
    loadMyOrders();
    myOrdersTimer = setInterval(loadMyOrders, 5000);
  } else {
    if (myOrdersTimer) {
      clearInterval(myOrdersTimer);
      myOrdersTimer = null;
    }
  }
}

async function loadMyOrders() {
  if (!currentTableId) return;
  try {
    const res = await fetch(`/api/orders/table/${currentTableId}`);
    const orders = await res.json();
    renderMyOrders(orders);
  } catch (err) {
    console.error('Failed to load orders:', err);
  }
}

function renderMyOrders(orders) {
  const empty = document.getElementById('myOrdersEmpty');
  const list = document.getElementById('myOrdersList');

  if (orders.length === 0) {
    empty.style.display = 'block';
    list.innerHTML = '';
    return;
  }

  empty.style.display = 'none';

  const statusIcons = {
    'pending_payment': 'fa-hourglass-half',
    'confirmed': 'fa-check-circle',
    'preparing': 'fa-fire-burner',
    'ready': 'fa-bell-concierge',
    'completed': 'fa-circle-check',
    'cancelled': 'fa-ban'
  };
  const statusLabels = {
    'pending_payment': 'Awaiting Payment',
    'confirmed': 'Confirmed',
    'preparing': 'Preparing',
    'ready': 'Ready to Serve',
    'completed': 'Completed',
    'cancelled': 'Cancelled'
  };

  list.innerHTML = orders.map(order => {
    const icon = statusIcons[order.status] || 'fa-clock';
    const label = statusLabels[order.status] || order.status;
    const time = new Date(order.orderTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    let cancelHtml = '';
    if (order.canCancel) {
      const mins = Math.floor(order.cancelTimeLeft / 60);
      const secs = order.cancelTimeLeft % 60;
      cancelHtml = `
        <div class="cancel-section">
          <button class="btn-cancel-order" onclick="cancelOrder('${order.id}')">
            <i class="fas fa-times-circle"></i> Cancel Order
          </button>
          <span class="cancel-timer">
            <i class="fas fa-hourglass-half"></i> ${mins}:${secs.toString().padStart(2, '0')} left
          </span>
        </div>
      `;
    }

    const itemsHtml = order.items.map(item => `
      <div class="my-order-item-row">
        <span>${item.image || '🍽️'} ${item.name} × ${item.quantity}</span>
        <span>₹${item.price * item.quantity}</span>
      </div>
    `).join('');

    return `
      <div class="my-order-card status-${order.status}">
        <div class="my-order-top">
          <div>
            <span class="my-order-id">${order.id}</span>
            <span class="my-order-time"><i class="fas fa-clock"></i> ${time}</span>
          </div>
          <span class="my-order-status status-badge-${order.status}">
            <i class="fas ${icon}"></i> ${label}
          </span>
        </div>
        <div class="my-order-items">${itemsHtml}</div>
        <div class="my-order-total">
          <span>Total</span>
          <span>₹${order.totalAmount}</span>
        </div>
        ${cancelHtml}
      </div>
    `;
  }).join('');
}

async function cancelOrder(orderId) {
  if (!confirm('Are you sure you want to cancel this order?')) return;

  try {
    const res = await fetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || 'Failed to cancel order.');
      return;
    }

    loadMyOrders();
  } catch (err) {
    alert('Failed to cancel order. Please try again.');
    console.error(err);
  }
}

// ═══════════════════════════════════════════════════════════
//  DISH REVIEWS
// ═══════════════════════════════════════════════════════════

let currentReviewDishId = null;
let selectedRating = 0;

function openReviewModal(dishId, dishName) {
  currentReviewDishId = dishId;
  selectedRating = 0;
  document.getElementById('reviewDishName').textContent = dishName;
  document.getElementById('reviewComment').value = '';
  document.getElementById('reviewModalOverlay').style.display = 'block';
  document.getElementById('reviewModal').style.display = 'flex';
  resetStarSelect();
  loadDishReviews(dishId);
}

function closeReviewModal() {
  document.getElementById('reviewModalOverlay').style.display = 'none';
  document.getElementById('reviewModal').style.display = 'none';
  currentReviewDishId = null;
}

function selectStar(star) {
  selectedRating = star;
  const stars = document.querySelectorAll('#reviewStarSelect .fa-star');
  stars.forEach((s, i) => {
    s.classList.toggle('star-active', i < star);
  });
}

function resetStarSelect() {
  const stars = document.querySelectorAll('#reviewStarSelect .fa-star');
  stars.forEach(s => s.classList.remove('star-active'));
}

async function loadDishReviews(dishId) {
  const list = document.getElementById('reviewList');
  const avg = document.getElementById('reviewAvg');
  list.innerHTML = '<p class="review-loading"><i class="fas fa-spinner fa-spin"></i> Loading reviews...</p>';

  try {
    const res = await fetch(`/api/reviews/${dishId}`);
    const reviews = await res.json();

    // Calculate average
    if (reviews.length > 0) {
      const avgRating = (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1);
      document.getElementById('reviewAvgStars').innerHTML = renderStars(parseFloat(avgRating));
      document.getElementById('reviewAvgText').textContent = `${avgRating} / 5 (${reviews.length} review${reviews.length !== 1 ? 's' : ''})`;
      avg.style.display = 'flex';
    } else {
      avg.style.display = 'none';
    }

    if (reviews.length === 0) {
      list.innerHTML = '<p class="review-empty"><i class="fas fa-comment-slash"></i> No reviews yet. Be the first to share your opinion!</p>';
      return;
    }

    list.innerHTML = reviews.map(r => {
      const time = new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      return `
        <div class="review-item">
          <div class="review-item-top">
            <span class="review-author"><i class="fas fa-user-circle"></i> ${r.customerName || 'Guest'}</span>
            <span class="review-date">${time}</span>
          </div>
          <div class="review-stars">${renderStars(r.rating)}</div>
          ${r.comment ? `<p class="review-text">${escapeHtml(r.comment)}</p>` : ''}
        </div>
      `;
    }).join('');
  } catch (err) {
    list.innerHTML = '<p class="review-empty">Failed to load reviews.</p>';
    console.error(err);
  }
}

function renderStars(rating) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= Math.floor(rating)) {
      html += '<i class="fas fa-star star-filled"></i>';
    } else if (i - rating < 1 && i - rating > 0) {
      html += '<i class="fas fa-star-half-alt star-filled"></i>';
    } else {
      html += '<i class="far fa-star star-empty"></i>';
    }
  }
  return html;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function submitReview() {
  if (!currentReviewDishId) return;
  if (selectedRating === 0) {
    alert('Please select a star rating.');
    return;
  }

  const comment = document.getElementById('reviewComment').value.trim();
  const customerName = document.getElementById('customerName')?.value?.trim() || 'Guest';
  const dishItem = menuItems.find(m => m.id === currentReviewDishId);

  const btn = document.getElementById('submitReviewBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dishId: currentReviewDishId,
        dishName: dishItem ? dishItem.name : '',
        customerName,
        rating: selectedRating,
        comment,
        tableId: currentTableId
      })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to submit review');
    }

    // Reset form and reload
    selectedRating = 0;
    resetStarSelect();
    document.getElementById('reviewComment').value = '';
    loadDishReviews(currentReviewDishId);
  } catch (err) {
    alert(err.message || 'Failed to submit review.');
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Review';
  }
}
