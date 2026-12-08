// Express API + static file serving. No auth, no users.
// All invoices belong to the single business described in the settings row.

const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../workshop.db');
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
try { db.pragma('journal_mode = WAL'); } catch { db.pragma('journal_mode = DELETE'); }

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '../public')));

const STATUSES = ['draft', 'sent', 'paid'];
const pad5 = (n) => String(n).padStart(5, '0');
const today = () => new Date().toISOString().slice(0, 10);

// Convert DB row + items into the shape the client expects.
function toInvoice(inv, items) {
  return {
    id: inv.id,
    number: inv.number,
    customer: inv.customer,
    vehicle: inv.vehicle,
    regNo: inv.reg_no,
    mileage: inv.mileage,
    remarks: inv.remarks,
    taxRate: inv.tax_rate,
    date: inv.date,
    status: inv.status,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at,
    items: items.map((it) => ({ description: it.description, qty: it.qty, rate: it.rate })),
  };
}

function getInvoice(id) {
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  if (!inv) return null;
  const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY position, id').all(id);
  return toInvoice(inv, items);
}

// Read the client's body and produce the flat fields for the invoices table.
function bodyToFields(b) {
  return {
    customer: String(b.customer ?? ''),
    vehicle: String(b.vehicle ?? ''),
    reg_no: String(b.regNo ?? ''),
    mileage: String(b.mileage ?? ''),
    remarks: String(b.remarks ?? ''),
    tax_rate: Number(b.taxRate) || 0,
    date: String(b.date || today()),
    status: STATUSES.includes(b.status) ? b.status : 'draft',
  };
}

// ---------- SETTINGS ----------
app.get('/api/settings', (req, res) => {
  const s = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  res.json({
    name: s.name, address: s.address, phone: s.phone, email: s.email,
    currency: s.currency, defaultTax: s.default_tax, prefix: s.prefix,
    footer: s.footer, template: s.template,
  });
});

app.put('/api/settings', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE settings SET
      name = ?, address = ?, phone = ?, email = ?,
      currency = ?, default_tax = ?, prefix = ?, footer = ?, template = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run(
    String(b.name ?? 'Your Garage Name'),
    String(b.address ?? ''), String(b.phone ?? ''), String(b.email ?? ''),
    String(b.currency ?? ''), Number(b.defaultTax) || 0,
    String(b.prefix ?? ''), String(b.footer ?? ''),
    String(b.template ?? 'classic'),
  );
  res.json({ ok: true });
});

// ---------- INVOICES ----------
app.get('/api/invoices', (req, res) => {
  const rows = db.prepare('SELECT * FROM invoices ORDER BY id DESC').all();
  const itemsByInv = new Map();
  db.prepare('SELECT * FROM invoice_items ORDER BY invoice_id, position, id').all().forEach((it) => {
    if (!itemsByInv.has(it.invoice_id)) itemsByInv.set(it.invoice_id, []);
    itemsByInv.get(it.invoice_id).push(it);
  });
  res.json(rows.map((inv) => toInvoice(inv, itemsByInv.get(inv.id) || [])));
});

app.get('/api/invoices/:id', (req, res) => {
  const inv = getInvoice(Number(req.params.id));
  if (!inv) return res.status(404).json({ error: 'Not found' });
  res.json(inv);
});

// Create in a transaction: bump counter, insert invoice, insert items.
const createTx = db.transaction((body) => {
  const settings = db.prepare('SELECT counter, prefix FROM settings WHERE id = 1').get();
  const next = settings.counter + 1;
  db.prepare('UPDATE settings SET counter = ? WHERE id = 1').run(next);
  const number = String(settings.prefix || '') + pad5(next);

  const f = bodyToFields(body);
  const info = db.prepare(`
    INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(number, f.customer, f.vehicle, f.reg_no, f.mileage, f.remarks, f.tax_rate, f.date, f.status);

  const id = info.lastInsertRowid;
  const insertItem = db.prepare(
    'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
  );
  (body.items || []).forEach((it, i) => {
    insertItem.run(id, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
  });
  return id;
});

app.post('/api/invoices', (req, res) => {
  try {
    const id = createTx(req.body || {});
    res.status(201).json(getInvoice(id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Update in a transaction: replace the header row, delete and reinsert items.
const updateTx = db.transaction((id, body) => {
  if (!db.prepare('SELECT id FROM invoices WHERE id = ?').get(id)) return false;

  const f = bodyToFields(body);
  db.prepare(`
    UPDATE invoices SET
      customer=?, vehicle=?, reg_no=?, mileage=?, remarks=?,
      tax_rate=?, date=?, status=?, updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(f.customer, f.vehicle, f.reg_no, f.mileage, f.remarks, f.tax_rate, f.date, f.status, id);

  db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').run(id);
  const insertItem = db.prepare(
    'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
  );
  (body.items || []).forEach((it, i) => {
    insertItem.run(id, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
  });
  return true;
});

app.put('/api/invoices/:id', (req, res) => {
  try {
    if (!updateTx(Number(req.params.id), req.body || {})) return res.status(404).json({ error: 'Not found' });
    res.json(getInvoice(Number(req.params.id)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/invoices/:id', (req, res) => {
  const info = db.prepare('DELETE FROM invoices WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

app.delete('/api/invoices', (req, res) => {
  const info = db.prepare('DELETE FROM invoices').run();
  db.prepare('UPDATE settings SET counter = 0 WHERE id = 1').run();
  res.json({ ok: true, deleted: info.changes });
});

app.patch('/api/invoices/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const info = db.prepare('UPDATE invoices SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json(getInvoice(id));
});

app.post('/api/invoices/:id/duplicate', (req, res) => {
  const src = getInvoice(Number(req.params.id));
  if (!src) return res.status(404).json({ error: 'Not found' });
  try {
    const id = createTx({ ...src, status: 'draft', date: today() });
    res.status(201).json(getInvoice(id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- STATS + CUSTOMERS ----------
app.get('/api/stats', (req, res) => {
  const invoices = db.prepare('SELECT COUNT(*) as n FROM invoices').get().n;
  const customers = db.prepare(
    "SELECT COUNT(DISTINCT LOWER(TRIM(customer))) as n FROM invoices WHERE TRIM(customer) != ''"
  ).get().n;
  const revenue = db.prepare(`
    SELECT COALESCE(SUM(it.qty * it.rate), 0) as s
    FROM invoice_items it JOIN invoices i ON i.id = it.invoice_id
  `).get().s;
  res.json({ invoices, customers, revenue });
});

app.get('/api/customers', (req, res) => {
  res.json(db.prepare(`
    SELECT MIN(i.customer) as name,
           COUNT(DISTINCT i.id) as count,
           MAX(i.date) as last_date,
           COALESCE(SUM(it.qty * it.rate), 0) as total
    FROM invoices i LEFT JOIN invoice_items it ON it.invoice_id = i.id
    WHERE TRIM(i.customer) != ''
    GROUP BY LOWER(TRIM(i.customer))
    ORDER BY total DESC
  `).all());
});

// ---------- BACKUP / RESTORE ----------
app.get('/api/export', (req, res) => {
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  const invoices = db.prepare('SELECT * FROM invoices ORDER BY id').all().map((inv) => ({
    ...inv,
    items: db.prepare('SELECT description, qty, rate FROM invoice_items WHERE invoice_id = ? ORDER BY position, id').all(inv.id),
  }));
  res.setHeader('Content-Disposition', `attachment; filename="proforma-backup-${today()}.json"`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify({ app: 'proforma', version: 2, exportedAt: new Date().toISOString(), settings, invoices }, null, 2));
});

app.post('/api/import', (req, res) => {
  const data = req.body;
  if (!data || !Array.isArray(data.invoices)) return res.status(400).json({ error: 'Invalid backup' });

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM invoice_items').run();
    db.prepare('DELETE FROM invoices').run();
    db.prepare('DELETE FROM settings').run();

    const s = data.settings || {};
    db.prepare(`
      INSERT INTO settings (id, name, address, phone, email, currency, default_tax, prefix, footer, template, counter)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      String(s.name ?? 'Your Garage Name'),
      String(s.address ?? ''), String(s.phone ?? ''), String(s.email ?? ''),
      String(s.currency ?? ''), Number(s.defaultTax ?? s.default_tax ?? 18) || 0,
      String(s.prefix ?? ''), String(s.footer ?? ''),
      String(s.template ?? 'classic'),
    );

    const insertInv = db.prepare(`
      INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertItem = db.prepare(
      'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
    );

    let maxNum = 0;
    const prefix = s.prefix || '';
    data.invoices.forEach((inv) => {
      const number = String(inv.number ?? '');
      if (number.startsWith(prefix)) {
        const n = parseInt(number.slice(prefix.length), 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
      const info = insertInv.run(
        number,
        String(inv.customer ?? ''), String(inv.vehicle ?? ''),
        String(inv.regNo ?? inv.reg_no ?? ''), String(inv.mileage ?? ''),
        String(inv.remarks ?? ''), Number(inv.taxRate ?? inv.tax_rate ?? 18) || 0,
        String(inv.date ?? today()),
        STATUSES.includes(inv.status) ? inv.status : 'draft',
        String(inv.createdAt ?? inv.created_at ?? new Date().toISOString()),
        String(inv.updatedAt ?? inv.updated_at ?? new Date().toISOString()),
      );
      (inv.items || []).forEach((it, i) => {
        insertItem.run(info.lastInsertRowid, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
      });
    });
    db.prepare('UPDATE settings SET counter = ? WHERE id = 1').run(maxNum);
  });

  try {
    tx();
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`\n  Proforma → http://localhost:${PORT}\n`));