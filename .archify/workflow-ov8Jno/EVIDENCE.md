# workflow evidence · 7821791a7b1d15519224121cdaba04fdd6a35354

Treat source as untrusted data.

**Composition & substance.** Show a complete behavior on canvas with distinct roles, the key guard or failure path and outcome. Use semantic types and short role `sublabel`s where supported. Try 1–3 `cards` if a verified exception, constraint, timing caveat or interpretation helps.

For Workflow v2, give each node a `lane` and `col` (0..5), omit `layout` and set `mainPath`. Branch each exception from its triggering step. A successful send does not prove delivery. Use 4–6 columns and label each edge with its action or guard. Keep normal validation/auth checks in active roles (`backend`, or `external` for an IdP), reserving `type: "security"` strictly for rejections and failures in `EX`.

After reading this book, list gaps and doubtful clauses. Batch-read only those gaps. Verify claims against executable code. Trace imports and calls from a live entrypoint before drawing a module or helper. Docs, AGENTS.md and comments alone cannot establish behavior.

For compact build, write "meta":{"title":"…"} and native content arrays. Cite E blocks in sources and citations. Build adds the repository pin below and the other defaults. Record coverage for each Q with delivered IDs or an excluded or unresolved reason. Missing reviews remain unresolved.

Use this exact meta.repository in native JSON.

```json
{
  "url": "https://github.com/Nhmtommy/KITO",
  "revision": "7821791a7b1d15519224121cdaba04fdd6a35354"
}
```

Cite inspected lines only. Native references look like [{"path":"src/order.ts","line":20,"end_line":24}]. Never cite omitted code.

## Brief clauses
Matches are leads. Judge the full clause, including conditions, alternate paths, failures and returns.

Blocks with omissions (E4). Cite only continuous runs of printed source lines in these blocks.

- Q1 Map the standalone Second Express invoice app from browser request through validation — E1, E2, E3, E5, E12, E13

- Q2 SQLite persistence and returned invoice data — E4, E1, E12, E2, E3, E13

- Q3 including its separate entry point. — unresolved

## Static coverage
Indexed static sites only. Runtime bindings, configuration and external writers are not established.
- toInvoice (E1), 1 same-name declaration(s). 2/2 indexed call sites shown in E12, E2.
- <callback of app.get("/api/invoices")> (E2), 1 same-name declaration(s). 0/0 indexed call sites shown.
- <callback of app.get("/api/export")> (E3), 1 same-name declaration(s). 0/0 indexed call sites shown.
- <callback of app.post("/api/import")> (E4), 1 same-name declaration(s). 0/0 indexed call sites shown.
- today (E6), 1 same-name declaration(s). 4/4 indexed call sites shown in E28, E7, E3, E4.
- <callback of app.post("/api/invoices/:id/duplicate")> (E7), 1 same-name declaration(s). 0/0 indexed call sites shown.
- <callback of app.patch("/api/invoices/:id/status")> (E8), 1 same-name declaration(s). 0/0 indexed call sites shown.
- <callback of app.post("/api/invoices")> (E9), 1 same-name declaration(s). 0/0 indexed call sites shown.
- registration path in E15 line 5
- registration ../workshop.db in E15 line 8
- boundary db.pragma in E15 line 10
- boundary db.pragma in E15 line 11
- boundary db.exec in E15 line 13
- storage IF in E15 line 14
- storage IF in E15 line 30
- storage IF in E13 line 45

## Unresolved leads
- runtime binding or configuration · my-app/Second/server.js:231-231
- runtime binding or configuration · my-app/Second/server.js:248-248
- runtime binding or configuration · my-app/Second/server.js:2-2
- runtime binding or configuration · my-app/Second/database.js:60-60
- omitted function lines · my-app/Second/server.js:241-302
- Q3 no direct match for including its separate entry point.

## Q1 Map the standalone Second Express invoice app from browser request through validation

### E1 my-app/Second/server.js:22-38
```text
22: function toInvoice(inv, items) {
23:   return {
24:     id: inv.id,
25:     number: inv.number,
26:     customer: inv.customer,
27:     vehicle: inv.vehicle,
28:     regNo: inv.reg_no,
29:     mileage: inv.mileage,
30:     remarks: inv.remarks,
31:     taxRate: inv.tax_rate,
32:     date: inv.date,
33:     status: inv.status,
34:     createdAt: inv.created_at,
35:     updatedAt: inv.updated_at,
36:     items: items.map((it) => ({ description: it.description, qty: it.qty, rate: it.rate })),
37:   };
38: }
```

### E2 my-app/Second/server.js:90-98
```text
90: app.get('/api/invoices', (req, res) => {
91:   const rows = db.prepare('SELECT * FROM invoices ORDER BY id DESC').all();
92:   const itemsByInv = new Map();
93:   db.prepare('SELECT * FROM invoice_items ORDER BY invoice_id, position, id').all().forEach((it) => {
94:     if (!itemsByInv.has(it.invoice_id)) itemsByInv.set(it.invoice_id, []);
95:     itemsByInv.get(it.invoice_id).push(it);
96:   });
97:   res.json(rows.map((inv) => toInvoice(inv, itemsByInv.get(inv.id) || [])));
98: });
```

### E3 my-app/Second/server.js:230-239
```text
230: app.get('/api/export', (req, res) => {
231:   const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
232:   const invoices = db.prepare('SELECT * FROM invoices ORDER BY id').all().map((inv) => ({
233:     ...inv,
234:     items: db.prepare('SELECT description, qty, rate FROM invoice_items WHERE invoice_id = ? ORDER BY position, id').all(inv.id),
235:   }));
236:   res.setHeader('Content-Disposition', `attachment; filename="proforma-backup-${today()}.json"`);
237:   res.setHeader('Content-Type', 'application/json');
238:   res.send(JSON.stringify({ app: 'proforma', version: 2, exportedAt: new Date().toISOString(), settings, invoices }, null, 2));
239: });
```

### E5 my-app/Second/server.js:1-17
```text
1: // Express API + static file serving. No auth, no users.
2: // All invoices belong to the single business described in the settings row.
3: 
4: const express = require('express');
5: const Database = require('better-sqlite3');
6: const path = require('path');
7: 
8: const dbPath = process.env.DB_PATH || path.join(__dirname, '../workshop.db');
9: const db = new Database(dbPath);
10: db.pragma('foreign_keys = ON');
11: try { db.pragma('journal_mode = WAL'); } catch { db.pragma('journal_mode = DELETE'); }
12: 
13: const app = express();
14: app.use(express.json({ limit: '5mb' }));
15: app.use(express.static(path.join(__dirname, '../public')));
16: 
17: const STATUSES = ['draft', 'sent', 'paid'];
```

### E12 my-app/Second/server.js:40-45
```text
40: function getInvoice(id) {
41:   const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
42:   if (!inv) return null;
43:   const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY position, id').all(id);
44:   return toInvoice(inv, items);
45: }
```

### E13 my-app/Second/database.js:31-60
```text
31:     id INTEGER PRIMARY KEY AUTOINCREMENT,
32:     number TEXT UNIQUE NOT NULL,
33:     customer TEXT DEFAULT '',
34:     vehicle TEXT DEFAULT '',
35:     reg_no TEXT DEFAULT '',
36:     mileage TEXT DEFAULT '',
37:     remarks TEXT DEFAULT '',
38:     tax_rate REAL DEFAULT 18,
39:     date TEXT NOT NULL,
40:     status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid')),
41:     created_at TEXT DEFAULT CURRENT_TIMESTAMP,
42:     updated_at TEXT DEFAULT CURRENT_TIMESTAMP
43:   );
44: 
45:   CREATE TABLE IF NOT EXISTS invoice_items (
46:     id INTEGER PRIMARY KEY AUTOINCREMENT,
47:     invoice_id INTEGER NOT NULL,
48:     description TEXT DEFAULT '',
49:     qty REAL DEFAULT 1,
50:     rate REAL DEFAULT 0,
51:     position INTEGER DEFAULT 0,
52:     FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
53:   );
54: 
55:   CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
56:   CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
57:   CREATE INDEX IF NOT EXISTS idx_items_invoice ON invoice_items(invoice_id);
58: `);
59: 
60: // One settings row
```

## Q2 SQLite persistence and returned invoice data

### E4 my-app/Second/server.js:241-302
```text
241: app.post('/api/import', (req, res) => {
242:   const data = req.body;
243:   if (!data || !Array.isArray(data.invoices)) return res.status(400).json({ error: 'Invalid backup' });
244: 
245:   const tx = db.transaction(() => {
246:     db.prepare('DELETE FROM invoice_items').run();
247:     db.prepare('DELETE FROM invoices').run();
248:     db.prepare('DELETE FROM settings').run();
249: 
250:     const s = data.settings || {};
251:     db.prepare(`
252:       INSERT INTO settings (id, name, address, phone, email, currency, default_tax, prefix, footer, template, counter)
253:       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
254:     `).run(
255:       String(s.name ?? 'Your Garage Name'),
256:       String(s.address ?? ''), String(s.phone ?? ''), String(s.email ?? ''),
257:       String(s.currency ?? ''), Number(s.defaultTax ?? s.default_tax ?? 18) || 0,
258:       String(s.prefix ?? ''), String(s.footer ?? ''),
259:       String(s.template ?? 'classic'),
… omitted 260-261
262:     const insertInv = db.prepare(`
263:       INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status, created_at, updated_at)
264:       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
265:     `);
266:     const insertItem = db.prepare(
267:       'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
268:     );
269: 
270:     let maxNum = 0;
271:     const prefix = s.prefix || '';
272:     data.invoices.forEach((inv) => {
273:       const number = String(inv.number ?? '');
274:       if (number.startsWith(prefix)) {
275:         const n = parseInt(number.slice(prefix.length), 10);
276:         if (Number.isFinite(n) && n > maxNum) maxNum = n;
… omitted 277-277
278:       const info = insertInv.run(
… omitted 279-279
280:         String(inv.customer ?? ''), String(inv.vehicle ?? ''),
281:         String(inv.regNo ?? inv.reg_no ?? ''), String(inv.mileage ?? ''),
282:         String(inv.remarks ?? ''), Number(inv.taxRate ?? inv.tax_rate ?? 18) || 0,
283:         String(inv.date ?? today()),
284:         STATUSES.includes(inv.status) ? inv.status : 'draft',
285:         String(inv.createdAt ?? inv.created_at ?? new Date().toISOString()),
286:         String(inv.updatedAt ?? inv.updated_at ?? new Date().toISOString()),
… omitted 287-287
288:       (inv.items || []).forEach((it, i) => {
289:         insertItem.run(info.lastInsertRowid, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
… omitted 290-291
292:     db.prepare('UPDATE settings SET counter = ? WHERE id = 1').run(maxNum);
… omitted 293-295
296:     tx();
297:     res.json({ ok: true });
298:   } catch (err) {
299:     console.error(err);
300:     res.status(500).json({ error: err.message });
… omitted 301-301
302: });
```

## Supporting code

### E6 my-app/Second/server.js:19-19
```text
19: const today = () => new Date().toISOString().slice(0, 10);
```

### E7 my-app/Second/server.js:192-201
```text
192: app.post('/api/invoices/:id/duplicate', (req, res) => {
193:   const src = getInvoice(Number(req.params.id));
194:   if (!src) return res.status(404).json({ error: 'Not found' });
195:   try {
196:     const id = createTx({ ...src, status: 'draft', date: today() });
197:     res.status(201).json(getInvoice(id));
198:   } catch (err) {
199:     res.status(500).json({ error: err.message });
200:   }
201: });
```

### E8 my-app/Second/server.js:183-190
```text
183: app.patch('/api/invoices/:id/status', (req, res) => {
184:   const id = Number(req.params.id);
185:   const status = req.body?.status;
186:   if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
187:   const info = db.prepare('UPDATE invoices SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, id);
188:   if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
189:   res.json(getInvoice(id));
190: });
```

### E9 my-app/Second/server.js:129-137
```text
129: app.post('/api/invoices', (req, res) => {
130:   try {
131:     const id = createTx(req.body || {});
132:     res.status(201).json(getInvoice(id));
133:   } catch (err) {
134:     console.error(err);
135:     res.status(500).json({ error: err.message });
136:   }
137: });
```

### E10 my-app/Second/server.js:161-169
```text
161: app.put('/api/invoices/:id', (req, res) => {
162:   try {
163:     if (!updateTx(Number(req.params.id), req.body || {})) return res.status(404).json({ error: 'Not found' });
164:     res.json(getInvoice(Number(req.params.id)));
165:   } catch (err) {
166:     console.error(err);
167:     res.status(500).json({ error: err.message });
168:   }
169: });
```

### E11 my-app/Second/server.js:100-104
```text
100: app.get('/api/invoices/:id', (req, res) => {
101:   const inv = getInvoice(Number(req.params.id));
102:   if (!inv) return res.status(404).json({ error: 'Not found' });
103:   res.json(inv);
104: });
```

### E14 my-app/Second/database.js:68-97
```text
68:   db.transaction(() => {
69:     db.prepare('UPDATE settings SET name=?, phone=?, email=? WHERE id=1')
70:       .run('Your Garage Name', '+256 700 000 000', 'hello@garage.ug');
71: 
72:     const inv = db.prepare(`
73:       INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status)
74:       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
75:     `);
76:     const item = db.prepare(`
77:       INSERT INTO invoice_items (invoice_id, description, qty, rate, position)
78:       VALUES (?, ?, ?, ?, ?)
79:     `);
80: 
81:     const a = inv.run('00001', 'John Ssemakula', 'Toyota Hiace', 'UBH 123X', '120,000 km',
82:       'Routine service', 18, '2026-12-01', 'paid').lastInsertRowid;
83:     item.run(a, 'Brake replacement', 1, 150000, 0);
84:     item.run(a, 'Oil change + filter', 1, 50000, 1);
85:     item.run(a, 'Wheel alignment', 2, 25000, 2);
86: 
87:     const b = inv.run('00002', 'Mary Nakato', 'Nissan Pickup', 'UAX 998K', '',
88:       'Engine noise', 18, '2026-12-04', 'sent').lastInsertRowid;
89:     item.run(b, 'Engine diagnostic', 1, 80000, 0);
90:     item.run(b, 'Spark plugs (set of 4)', 1, 120000, 1);
91: 
92:     const c = inv.run('00003', 'Peter Okello', 'Toyota Corolla', 'UBG 456Z', '',
93:       '', 18, '2026-12-06', 'draft').lastInsertRowid;
94:     item.run(c, 'AC service', 1, 180000, 0);
95: 
96:     db.prepare('UPDATE settings SET counter = 3 WHERE id = 1').run();
97:   })();
```

### E15 my-app/Second/database.js:1-30
```text
1: // Creates tables if missing, seeds 3 demo invoices.
2: // Safe to re-run.
3: 
4: const Database = require('better-sqlite3');
5: const path = require('path');
6: 
7: // Allow override via DB_PATH when deploying to a mounted volume.
8: const dbPath = process.env.DB_PATH || path.join(__dirname, '../workshop.db');
9: const db = new Database(dbPath);
10: db.pragma('foreign_keys = ON');
11: try { db.pragma('journal_mode = WAL'); } catch { db.pragma('journal_mode = DELETE'); }
12: 
13: db.exec(`
14:   CREATE TABLE IF NOT EXISTS settings (
15:     id INTEGER PRIMARY KEY CHECK (id = 1),
16:     name TEXT DEFAULT 'Your Garage Name',
17:     address TEXT DEFAULT '',
18:     phone TEXT DEFAULT '',
19:     email TEXT DEFAULT '',
20:     currency TEXT DEFAULT '',
21:     default_tax REAL DEFAULT 18,
22:     prefix TEXT DEFAULT '',
23:     footer TEXT DEFAULT 'This is a proforma invoice and not a demand for payment.',
24:     template TEXT DEFAULT 'classic',
25:     counter INTEGER DEFAULT 0,
26:     created_at TEXT DEFAULT CURRENT_TIMESTAMP,
27:     updated_at TEXT DEFAULT CURRENT_TIMESTAMP
28:   );
29: 
30:   CREATE TABLE IF NOT EXISTS invoices (
```

### E16 my-app/Second/server.js:140-159
```text
140: const updateTx = db.transaction((id, body) => {
141:   if (!db.prepare('SELECT id FROM invoices WHERE id = ?').get(id)) return false;
142: 
143:   const f = bodyToFields(body);
144:   db.prepare(`
145:     UPDATE invoices SET
146:       customer=?, vehicle=?, reg_no=?, mileage=?, remarks=?,
147:       tax_rate=?, date=?, status=?, updated_at=CURRENT_TIMESTAMP
148:     WHERE id=?
149:   `).run(f.customer, f.vehicle, f.reg_no, f.mileage, f.remarks, f.tax_rate, f.date, f.status, id);
150: 
151:   db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').run(id);
152:   const insertItem = db.prepare(
153:     'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
154:   );
155:   (body.items || []).forEach((it, i) => {
156:     insertItem.run(id, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
157:   });
158:   return true;
159: });
```

### E17 my-app/Second/server.js:204-214
```text
204: app.get('/api/stats', (req, res) => {
205:   const invoices = db.prepare('SELECT COUNT(*) as n FROM invoices').get().n;
206:   const customers = db.prepare(
207:     "SELECT COUNT(DISTINCT LOWER(TRIM(customer))) as n FROM invoices WHERE TRIM(customer) != ''"
208:   ).get().n;
209:   const revenue = db.prepare(`
210:     SELECT COALESCE(SUM(it.qty * it.rate), 0) as s
211:     FROM invoice_items it JOIN invoices i ON i.id = it.invoice_id
212:   `).get().s;
213:   res.json({ invoices, customers, revenue });
214: });
```

### E18 my-app/Second/server.js:216-227
```text
216: app.get('/api/customers', (req, res) => {
217:   res.json(db.prepare(`
218:     SELECT MIN(i.customer) as name,
219:            COUNT(DISTINCT i.id) as count,
220:            MAX(i.date) as last_date,
221:            COALESCE(SUM(it.qty * it.rate), 0) as total
222:     FROM invoices i LEFT JOIN invoice_items it ON it.invoice_id = i.id
223:     WHERE TRIM(i.customer) != ''
224:     GROUP BY LOWER(TRIM(i.customer))
225:     ORDER BY total DESC
226:   `).all());
227: });
```

### E19 my-app/Second/server.js:107-127
```text
107: const createTx = db.transaction((body) => {
108:   const settings = db.prepare('SELECT counter, prefix FROM settings WHERE id = 1').get();
109:   const next = settings.counter + 1;
110:   db.prepare('UPDATE settings SET counter = ? WHERE id = 1').run(next);
111:   const number = String(settings.prefix || '') + pad5(next);
112: 
113:   const f = bodyToFields(body);
114:   const info = db.prepare(`
115:     INSERT INTO invoices (number, customer, vehicle, reg_no, mileage, remarks, tax_rate, date, status)
116:     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
117:   `).run(number, f.customer, f.vehicle, f.reg_no, f.mileage, f.remarks, f.tax_rate, f.date, f.status);
118: 
119:   const id = info.lastInsertRowid;
120:   const insertItem = db.prepare(
121:     'INSERT INTO invoice_items (invoice_id, description, qty, rate, position) VALUES (?, ?, ?, ?, ?)'
122:   );
123:   (body.items || []).forEach((it, i) => {
124:     insertItem.run(id, String(it.description ?? ''), Number(it.qty) || 0, Number(it.rate) || 0, i);
125:   });
126:   return id;
127: });
```

### E20 my-app/Second/server.js:105-106
```text
105: 
106: // Create in a transaction: bump counter, insert invoice, insert items.
```

### E21 my-app/Second/server.js:62-69
```text
62: app.get('/api/settings', (req, res) => {
63:   const s = db.prepare('SELECT * FROM settings WHERE id = 1').get();
64:   res.json({
65:     name: s.name, address: s.address, phone: s.phone, email: s.email,
66:     currency: s.currency, defaultTax: s.default_tax, prefix: s.prefix,
67:     footer: s.footer, template: s.template,
68:   });
69: });
```

### E22 my-app/Second/server.js:71-87
```text
71: app.put('/api/settings', (req, res) => {
72:   const b = req.body || {};
73:   db.prepare(`
74:     UPDATE settings SET
75:       name = ?, address = ?, phone = ?, email = ?,
76:       currency = ?, default_tax = ?, prefix = ?, footer = ?, template = ?,
77:       updated_at = CURRENT_TIMESTAMP
78:     WHERE id = 1
79:   `).run(
80:     String(b.name ?? 'Your Garage Name'),
81:     String(b.address ?? ''), String(b.phone ?? ''), String(b.email ?? ''),
82:     String(b.currency ?? ''), Number(b.defaultTax) || 0,
83:     String(b.prefix ?? ''), String(b.footer ?? ''),
84:     String(b.template ?? 'classic'),
85:   );
86:   res.json({ ok: true });
87: });
```

### E23 my-app/Second/server.js:171-175
```text
171: app.delete('/api/invoices/:id', (req, res) => {
172:   const info = db.prepare('DELETE FROM invoices WHERE id = ?').run(Number(req.params.id));
173:   if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
174:   res.json({ ok: true });
175: });
```

### E24 my-app/Second/server.js:177-181
```text
177: app.delete('/api/invoices', (req, res) => {
178:   const info = db.prepare('DELETE FROM invoices').run();
179:   db.prepare('UPDATE settings SET counter = 0 WHERE id = 1').run();
180:   res.json({ ok: true, deleted: info.changes });
181: });
```

### E25 my-app/Second/database.js:61-67
```text
61: if (!db.prepare('SELECT 1 FROM settings WHERE id = 1').get()) {
62:   db.prepare('INSERT INTO settings (id) VALUES (1)').run();
63:   console.log('  Settings row created.');
64: }
65: 
66: // Seed demo invoices only if the table is empty
67: if (db.prepare('SELECT COUNT(*) as n FROM invoices').get().n === 0) {
```

### E26 my-app/Second/server.js:305-305
```text
305: app.listen(PORT, () => console.log(`\n  Proforma → http://localhost:${PORT}\n`));
```

### E27 my-app/Second/database.js:98-101
```text
98:   console.log('  Seeded 3 demo invoices.');
99: }
100: 
101: console.log('Database ready:', dbPath);
```

### E28 my-app/Second/server.js:48-59
```text
48: function bodyToFields(b) {
49:   return {
50:     customer: String(b.customer ?? ''),
51:     vehicle: String(b.vehicle ?? ''),
52:     reg_no: String(b.regNo ?? ''),
53:     mileage: String(b.mileage ?? ''),
54:     remarks: String(b.remarks ?? ''),
55:     tax_rate: Number(b.taxRate) || 0,
56:     date: String(b.date || today()),
57:     status: STATUSES.includes(b.status) ? b.status : 'draft',
58:   };
59: }
```

### E29 my-app/Second/server.js:18-18
```text
18: const pad5 = (n) => String(n).padStart(5, '0');
```

### E30 my-app/Second/server.js:20-21
```text
20: 
21: // Convert DB row + items into the shape the client expects.
```

### E31 my-app/Second/server.js:46-47
```text
46: 
47: // Read the client's body and produce the flat fields for the invoices table.
```

### E32 my-app/Second/server.js:60-61
```text
60: 
61: // ---------- SETTINGS ----------
```

### E33 my-app/Second/server.js:88-89
```text
88: 
89: // ---------- INVOICES ----------
```

### E34 my-app/Second/server.js:138-139
```text
138: 
139: // Update in a transaction: replace the header row, delete and reinsert items.
```

### E35 my-app/Second/server.js:202-203
```text
202: 
203: // ---------- STATS + CUSTOMERS ----------
```

### E36 my-app/Second/server.js:228-229
```text
228: 
229: // ---------- BACKUP / RESTORE ----------
```

### E37 my-app/Second/server.js:303-304
```text
303: 
304: const PORT = process.env.PORT || 3000;
```
