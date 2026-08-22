const { DatabaseSync } = require("node:sqlite");
const crypto = require("crypto");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
  if (!password || !storedPassword || !storedPassword.includes(":")) {
    return false;
  }
  const [salt, storedHash] = storedPassword.split(":");
  const hash = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHash, "hex");
  return stored.length === hash.length && crypto.timingSafeEqual(stored, hash);
}

function initDatabase(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      shop_name TEXT NOT NULL DEFAULT 'My Store',
      shop_tagline TEXT NOT NULL DEFAULT 'Point of Sale & Billing',
      country TEXT NOT NULL DEFAULT 'United Arab Emirates',
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      tax_label TEXT NOT NULL DEFAULT 'VAT',
      tax_id TEXT NOT NULL DEFAULT '',
      default_tax_rate REAL NOT NULL DEFAULT 5,
      currency_code TEXT NOT NULL DEFAULT 'AED',
      currency_symbol TEXT NOT NULL DEFAULT 'AED',
      invoice_prefix TEXT NOT NULL DEFAULT 'INV-',
      next_invoice_number INTEGER NOT NULL DEFAULT 1,
      enable_b2b_fields INTEGER NOT NULL DEFAULT 0,
      enable_warranty_fields INTEGER NOT NULL DEFAULT 0,
      show_arabic_labels INTEGER NOT NULL DEFAULT 0,
      receipt_footer TEXT NOT NULL DEFAULT 'Thank you for your business!',
      logo_data_url TEXT NOT NULL DEFAULT '',
      print_format TEXT NOT NULL DEFAULT 'a4',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('owner', 'staff')),
      active INTEGER NOT NULL DEFAULT 1,
      totp_secret TEXT NOT NULL DEFAULT '',
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      category TEXT NOT NULL DEFAULT 'General',
      vat REAL NOT NULL DEFAULT 5 CHECK (vat >= 0 AND vat <= 100),
      vat_applicable INTEGER NOT NULL DEFAULT 1,
      serial_number TEXT NOT NULL DEFAULT '',
      warranty_months INTEGER NOT NULL DEFAULT 0 CHECK (warranty_months >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      date TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT '',
      customer_location TEXT NOT NULL DEFAULT '',
      customer_contact TEXT NOT NULL DEFAULT '',
      customer_trn TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL DEFAULT 0,
      vat_total REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      discount_type TEXT NOT NULL DEFAULT 'flat' CHECK (discount_type IN ('flat', 'percentage')),
      grand_total REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'Cash',
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Voided')),
      details_json TEXT NOT NULL DEFAULT '{}',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      qty REAL NOT NULL,
      rate REAL NOT NULL,
      serial_number TEXT NOT NULL DEFAULT '',
      warranty_months INTEGER NOT NULL DEFAULT 0,
      warranty_until TEXT,
      vat REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
    CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
  `);

  // Safe migration for existing databases
  const settingsCols = db.prepare(`PRAGMA table_info(settings)`).all().map((c) => c.name);
  if (!settingsCols.includes("print_format")) {
    db.exec(`ALTER TABLE settings ADD COLUMN print_format TEXT NOT NULL DEFAULT 'a4'`);
  }
  if (!settingsCols.includes("country")) {
    db.exec(`ALTER TABLE settings ADD COLUMN country TEXT NOT NULL DEFAULT 'United Arab Emirates'`);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all().map((c) => c.name);
  if (!userCols.includes("totp_secret")) {
    db.exec(`ALTER TABLE users ADD COLUMN totp_secret TEXT NOT NULL DEFAULT ''`);
  }
  if (!userCols.includes("totp_enabled")) {
    db.exec(`ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0`);
  }

  // Seed default settings if missing
  db.prepare(`INSERT OR IGNORE INTO settings (id) VALUES (1)`).run();

  // Seed default owner and staff users on first run
  const userCount = db.prepare(`SELECT COUNT(*) AS count FROM users`).get().count;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, active)
      VALUES (?, ?, ?, ?, 1)
    `);
    insertUser.run("Owner", "owner@pos.com", hashPassword("owner123"), "owner");
    insertUser.run("Billing Staff", "staff@pos.com", hashPassword("staff123"), "staff");
  }

  return db;
}

function runTransaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

module.exports = {
  initDatabase,
  runTransaction,
  hashPassword,
  verifyPassword
};
