<div align="center">

# 🍽️ Hotel Delights — QR Code Ordering System

**A full-stack restaurant ordering platform where customers scan QR codes to browse the menu and place orders, while admins manage everything from a powerful dashboard.**

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

</div>

---

## 📋 Table of Contents

- [About](#-about)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Usage](#-usage)
- [API Endpoints](#-api-endpoints)
- [Screenshots](#-screenshots)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🔍 About

**Hotel Delights** is a modern, contactless restaurant ordering system. Each table has a unique QR code — customers simply scan it with their phone to view the digital menu, add items to their cart, and place an order. The admin dashboard provides real-time order tracking, menu management, table management, and UPI payment configuration.

---

## ✨ Features

### 👨‍🍳 Customer Side
- **QR Code Scanning** — Scan the table QR code to instantly open the digital menu
- **Interactive Menu** — Browse dishes by category with search functionality
- **Cart System** — Add/remove items, adjust quantities, and view order summary
- **Order Placement** — Place orders directly from the phone with table auto-detection
- **UPI Payment** — Integrated UPI QR code for seamless digital payment
- **Responsive Design** — Works perfectly on mobile, tablet, and desktop

### 🛡️ Admin Panel
- **Secure Login** — Token-based authentication for admin access
- **Dashboard** — Real-time overview of orders, revenue, and popular items
- **Menu Management** — Add, edit, delete menu items with images and categories
- **Order Management** — View, accept, complete, or cancel orders in real time
- **Table Management** — Create, edit, and manage restaurant tables
- **QR Code Generator** — Auto-generate unique QR codes for each table
- **UPI Settings** — Configure UPI ID, merchant name, and payment QR code
- **Order History & Analytics** — Track revenue and order trends

---

## 🛠️ Tech Stack

| Layer        | Technology                          |
|-------------|--------------------------------------|
| **Backend**  | Node.js, Express.js                 |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript     |
| **Database** | JSON file-based storage             |
| **QR Codes** | `qrcode` npm package                |
| **Styling**  | Custom CSS, Font Awesome, Poppins   |
| **Auth**     | Token-based (Bearer tokens)         |

---

## 📁 Project Structure

```
Hotel/
├── backend/
│   ├── server.js            # Express server & API routes
│   └── qr-generator.js      # QR code generation utility
├── database/
│   ├── menu.json             # Menu items data
│   ├── orders.json           # Orders data
│   ├── settings.json         # UPI & merchant settings
│   └── tables.json           # Table configuration
├── frontend/
│   ├── index.html            # Landing page
│   ├── menu.html             # Customer menu & cart
│   ├── scanner.html          # QR scanner & table selection
│   ├── admin.html            # Admin dashboard
│   ├── qr-codes.html         # QR code management page
│   ├── css/
│   │   └── style.css         # Global styles
│   ├── js/
│   │   ├── admin.js          # Admin panel logic
│   │   └── menu.js           # Menu & cart logic
│   └── qr-codes/             # Generated QR code images
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- npm (comes with Node.js)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/sanikaghorpade09-lab/Hotel.git
   cd Hotel/Hotel
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Generate QR codes for tables**
   ```bash
   npm run generate-qr
   ```

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open in browser**
   ```
   Local:    http://localhost:3000
   Admin:    http://localhost:3000/admin
   ```

> **Tip:** Use `npm run dev` for development with auto-reload (requires nodemon).

---

## 📖 Usage

### Customer Flow
1. Scan the **QR code** on your table (or select a table manually)
2. Browse the **digital menu** — filter by category or search
3. Add items to your **cart** and review your order
4. **Place your order** — it instantly appears on the admin dashboard
5. Pay via **UPI** using the displayed payment QR code

### Admin Flow
1. Navigate to `/admin` and log in
2. **Dashboard** — Monitor live orders, revenue, and trends
3. **Orders** — Accept, prepare, complete, or cancel incoming orders
4. **Menu** — Add new dishes, update prices, toggle availability
5. **Tables** — Manage table layouts and regenerate QR codes
6. **Settings** — Update UPI payment details and merchant info

### Default Admin Credentials
| Field    | Value       |
|----------|-------------|
| Username | `admin`     |
| Password | `admin123`  |

> ⚠️ **Change default credentials before deploying to production!**

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint              | Description           | Auth     |
|--------|-----------------------|-----------------------|----------|
| POST   | `/api/admin/login`    | Admin login           | No       |
| GET    | `/api/admin/verify`   | Verify token          | Required |
| POST   | `/api/admin/logout`   | Admin logout          | Required |

### Menu
| Method | Endpoint           | Description           | Auth     |
|--------|--------------------|-----------------------|----------|
| GET    | `/api/menu`        | Get all menu items    | No       |
| POST   | `/api/menu`        | Add menu item         | Required |
| PUT    | `/api/menu/:id`    | Update menu item      | Required |
| DELETE | `/api/menu/:id`    | Delete menu item      | Required |

### Orders
| Method | Endpoint                  | Description           | Auth     |
|--------|---------------------------|-----------------------|----------|
| GET    | `/api/orders`             | Get all orders        | Required |
| POST   | `/api/orders`             | Place new order       | No       |
| PUT    | `/api/orders/:id/status`  | Update order status   | Required |
| DELETE | `/api/orders/:id`         | Delete order          | Required |

### Tables
| Method | Endpoint          | Description             | Auth     |
|--------|-------------------|-------------------------|----------|
| GET    | `/api/tables`     | Get all tables          | No       |
| POST   | `/api/tables`     | Add a table             | Required |
| PUT    | `/api/tables/:id` | Update table            | Required |
| DELETE | `/api/tables/:id` | Delete table            | Required |

### Settings
| Method | Endpoint         | Description             | Auth     |
|--------|------------------|-------------------------|----------|
| GET    | `/api/settings`  | Get payment settings    | No       |
| PUT    | `/api/settings`  | Update payment settings | Required |

---

## 🖼️ Screenshots

> _Add screenshots of the landing page, menu, cart, and admin dashboard here._

| Landing Page | Digital Menu | Admin Dashboard |
|:---:|:---:|:---:|
| _screenshot_ | _screenshot_ | _screenshot_ |

---

## 🤝 Contributing

Contributions are welcome! Here's how:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'Add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Made with ❤️ by [sanikaghorpade09-lab](https://github.com/sanikaghorpade09-lab)**

⭐ Star this repo if you found it useful!

</div>