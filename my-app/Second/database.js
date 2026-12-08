// Creates tables if missing, seeds 3 demo invoices.
// Safe to re-run.

const Database = require('better-sqlite3');
const path = require('path');

// Allow override via DB_PATH when deploying to a mounted volume.
const dbPath = process.env.DB_PATH || path.join(__dirname, '../workshop.db');
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
try { db.pragma('journal_mode = WAL'); } catch { db.pragma('journal_mode = DELETE'); }

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT DEFAULT 'Your Garage Name',
    address TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    currency TEXT DEFAULT '',
    default_tax REAL DEFAULT 18,
    prefix TEXT DEFAULT '',
    footer TEXT DEFAULT 'This is a proforma invoice and not a demand for payment.',
    template TEXT DEFAULT 'classic',
    counter INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number TEXT UNIQUE NOT NULL,
    customer TEXT DEFAULT '',
    vehicle TEXT DEFAULT '',
    reg_no TEXT DEFAULT '',
    mileage TEXT DEFAULT '',
    remarks TEXT DEFAULT '',
    tax_rate REAL DEFAULT 18,
    date TEXT NOT NULL,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL,
    description TEXT DEFAULT '',
    qty REAL DEFAULT 1,
    rate REAL DEFAULT 0,
    position INTEGER DEFAULT 0,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
  CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
  CREATE INDEX IF NOT EXISTS idx_items_invoice ON invoice_items(invoice_id);
`);

// One settings row
if (!db.prepare('SELECT 1 FROM settings WHERE id = 1').get()) {
  db.prepare('INSERT INTO settings (id) VALUES (1)').run();
  console.log('  Settings row created.');
}

// Seed demo invoices only if the table is empty
if (db.prepare('SELECT COUNT(*) as n FROM invoices').get().n === 0) {
  db.transaction(() => {
    db.prepare('UPDATE settings SET name=?, phone=?, email=? WHERE id=1')
      .run('Your Garage Name', '+256 700 000 000', 'hello@garage.ug');

    const inv = db.prepare(`
      INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const item = db.prepare(`
      INSERT INTO invoice_items (invoice_id, description, qty, rate, position)
      VALUES (?, ?, ?, ?, ?)
    `);

    const a = inv.run('00001', 'John Ssemakula', 'Toyota Hiace', 'UBH 123X', '120,000 km',
      'Routine service', 18, '2026-12-01', 'paid').lastInsertRowid;
    item.run(a, 'Brake replacement', 1, 150000, 0);
    item.run(a, 'Oil change + filter', 1, 50000, 1);
    item.run(a, 'Wheel alignment', 2, 25000, 2);

    const b = inv.run('00002', 'Mary Nakato', 'Nissan Pickup', 'UAX 998K', '',
      'Engine noise', 18, '2026-12-04', 'sent').lastInsertRowid;
    item.run(b, 'Engine diagnostic', 1, 80000, 0);
    item.run(b, 'Spark plugs (set of 4)', 1, 120000, 1);

    const c = inv.run('00003', 'Peter Okello', 'Toyota Corolla', 'UBG 456Z', '',
      '', 18, '2026-12-06', 'draft').lastInsertRowid;
    item.run(c, 'AC service', 1, 180000, 0);

    db.prepare('UPDATE settings SET counter = 3 WHERE id = 1').run();
  })();
  console.log('  Seeded 3 demo invoices.');
}

console.log('Database ready:', dbPath);