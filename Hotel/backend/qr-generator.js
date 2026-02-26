/* ══════════════════════════════════════════════════════════
   QR Code Generator Script
   Run: npm run generate-qr
   Reads tables from data/tables.json and generates QR codes
   ══════════════════════════════════════════════════════════ */

const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ─── Auto-detect Network IP ───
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

// ─── Configuration ───
const IP = getLocalIP();
const PORT = 3000;
const BASE_URL = `http://${IP}:${PORT}`;
const OUTPUT_DIR = path.join(__dirname, '..', 'frontend', 'qr-codes');
const TABLES_FILE = path.join(__dirname, '..', 'database', 'tables.json');

function loadTables() {
  try {
    return JSON.parse(fs.readFileSync(TABLES_FILE, 'utf8'));
  } catch (e) {
    console.error('  ❌ Could not read data/tables.json. Make sure the server has been started at least once.');
    process.exit(1);
  }
}

async function generateQRCodes() {
  const tables = loadTables();

  // Create output directory
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Clear old QR code files
  const existing = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.png'));
  existing.forEach(f => fs.unlinkSync(path.join(OUTPUT_DIR, f)));

  console.log('');
  console.log('╔══════════════════════════════════════╗');
  console.log('║   Generating QR Codes for Tables     ║');
  console.log('╚══════════════════════════════════════╝');
  console.log(`  Tables found: ${tables.length}`);
  console.log('');

  for (const table of tables) {
    const url = `${BASE_URL}/menu?table=${table.id}`;
    const safeName = table.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `${safeName}_${table.id}.png`;
    const filePath = path.join(OUTPUT_DIR, fileName);

    await QRCode.toFile(filePath, url, {
      width: 400,
      margin: 2,
      color: { dark: '#2c3e50', light: '#ffffff' }
    });

    console.log(`  ✅ ${table.name} (${table.id}): ${fileName}`);
  }

  // Generate HTML page with all QR codes for easy printing
  let html = `<!DOCTYPE html>
<html>
<head>
  <title>QR Codes - Hotel Delights</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 30px; }
    .card { text-align: center; border: 2px solid #ddd; border-radius: 12px; padding: 20px; page-break-inside: avoid; }
    .card img { width: 200px; height: 200px; }
    .card h2 { margin: 10px 0 4px; color: #e67e22; }
    .card p { font-size: 12px; color: #999; }
    .card .table-id { font-size: 10px; color: #bbb; margin-top: 4px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <h1 class="no-print">Hotel Delights - Table QR Codes</h1>
  <p class="no-print">Print this page and place each QR code on the corresponding table.</p>
  <button class="no-print" onclick="window.print()" style="padding:10px 20px;font-size:16px;margin-bottom:20px;cursor:pointer;">🖨️ Print QR Codes</button>
  <div class="grid">`;

  for (const table of tables) {
    const safeName = table.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `${safeName}_${table.id}.png`;
    html += `
    <div class="card">
      <img src="/qr-codes/${fileName}" alt="${table.name}">
      <h2>${table.name}</h2>
      <p>Scan to view menu & order</p>
      <p class="table-id">${table.id}</p>
    </div>`;
  }

  html += `
  </div>
</body>
</html>`;

  const htmlPath = path.join(__dirname, '..', 'frontend', 'qr-codes.html');
  fs.writeFileSync(htmlPath, html, 'utf8');

  console.log('');
  console.log(`  📄 Printable page: ${htmlPath}`);
  console.log('');
  console.log('  Done! Open http://localhost:3000/qr-codes.html to print.');
  console.log('');
}

generateQRCodes().catch(console.error);
