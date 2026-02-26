# Hotel Delights - QR Code Ordering System

A restaurant ordering system where customers scan a QR code at their table to browse the menu and place orders. Admins can manage the menu, view orders with table numbers, and track order status in real time.

## Features

- **QR Code Scanning** — Each table has a unique QR code that opens the digital menu
- **Customer Menu** — Beautiful mobile-friendly menu with categories, search, and cart
- **Order Placement** — Customers select dishes, set quantities, and place orders
- **Admin Dashboard** — View all orders with table number, items, time, and status
- **Menu Management** — Add, edit, delete dishes and toggle availability
- **QR Code Generator** — Generate and print QR codes for all tables
- **Live Refresh** — Orders auto-refresh every 10 seconds on admin panel

## Project Structure

```
Hotel/
├── server.js              # Express server with API routes
├── package.json           # Dependencies and scripts
├── qr-generator.js        # Script to generate QR code images
├── data/
│   ├── menu.json          # Menu items storage
│   └── orders.json        # Orders storage
└── public/
    ├── index.html          # Landing page
    ├── menu.html           # Customer menu page
    ├── admin.html          # Admin dashboard
    ├── css/
    │   └── style.css       # All styles
    └── js/
        ├── menu.js         # Customer menu logic
        └── admin.js        # Admin panel logic
```

## Setup & Run

1. **Install dependencies:**
   ```
   npm install
   ```

2. **Start the server:**
   ```
   npm start
   ```

3. **Open in browser:**
   - Home: http://localhost:3000
   - Customer Menu (Table 1): http://localhost:3000/menu?table=1
   - Admin Panel: http://localhost:3000/admin

4. **Generate QR codes for tables:**
   ```
   npm run generate-qr
   ```

## How It Works

1. **Generate QR codes** from the Admin Panel (QR Codes section) or by running `npm run generate-qr`
2. **Print and place** each QR code on its corresponding table
3. **Customers scan** the QR code with their phone camera
4. The **menu page opens** automatically with the table number embedded
5. Customers **browse, add items to cart**, and **place their order**
6. The **admin panel** shows the order with:
   - Table number
   - Customer name
   - Items ordered with quantities
   - Order time
   - Order status (Pending → Preparing → Ready → Completed)

## API Endpoints

| Method | Endpoint           | Description              |
|--------|-------------------|--------------------------|
| GET    | /api/menu          | Get all menu items       |
| POST   | /api/menu          | Add new menu item        |
| PUT    | /api/menu/:id      | Update menu item         |
| DELETE | /api/menu/:id      | Delete menu item         |
| GET    | /api/orders        | Get all orders           |
| POST   | /api/orders        | Place a new order        |
| PUT    | /api/orders/:id    | Update order status      |
| DELETE | /api/orders/:id    | Delete an order          |
