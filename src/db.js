import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { seed } from "./seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
const dbFile = path.join(dataDir, "restaurant.sqlite");

export const db = new DatabaseSync(dbFile);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

export function tx(fn) {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  avatar TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS menu (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  image TEXT DEFAULT '',
  description TEXT DEFAULT '',
  available INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  customer_name TEXT NOT NULL,
  table_no TEXT NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  source TEXT NOT NULL DEFAULT 'pos',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  menu_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  qty INTEGER NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  table_no TEXT NOT NULL,
  customer TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'Cash',
  subtotal REAL NOT NULL,
  tax REAL NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid',
  created_at TEXT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit TEXT NOT NULL,
  stock REAL NOT NULL DEFAULT 0,
  threshold REAL NOT NULL DEFAULT 0,
  supplier TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  role TEXT NOT NULL,
  shift TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  table_no TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);
`;

function count(table) {
  return db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
}

export function initDb() {
  db.exec(SCHEMA);

  if (count("users") === 0) {
    db.prepare(
      "INSERT INTO users (id,email,password_hash,name,role,avatar) VALUES (?,?,?,?,?,?)",
    ).run(
      "u_admin",
      process.env.DEMO_EMAIL || "admin@restaurant.app",
      bcrypt.hashSync(process.env.DEMO_PASSWORD || "demo1234", 10),
      "Alex Morgan",
      "Owner",
      "",
    );
  }

  if (count("customers") === 0) {
    db.prepare(
      "INSERT INTO customers (id,email,password_hash,name,phone,created_at) VALUES (?,?,?,?,?,?)",
    ).run(
      "c_demo",
      "guest@restaurant.app",
      bcrypt.hashSync("guest1234", 10),
      "Demo Guest",
      "+1 555 0199",
      new Date().toISOString(),
    );
  }

  if (count("menu") === 0) {
    const ins = db.prepare(
      "INSERT INTO menu (id,name,category,price,image,description,available) VALUES (?,?,?,?,?,?,1)",
    );
    tx(() =>
      seed.menu.forEach((m) =>
        ins.run(
          m.id,
          m.name,
          m.category,
          m.price,
          m.image,
          m.description || "",
        ),
      ),
    );
  }

  if (count("inventory") === 0) {
    const ins = db.prepare(
      "INSERT INTO inventory (id,name,sku,unit,stock,threshold,supplier,updated_at) VALUES (?,?,?,?,?,?,?,?)",
    );
    tx(() =>
      seed.inventory.forEach((i) =>
        ins.run(
          i.id,
          i.name,
          i.sku,
          i.unit,
          i.stock,
          i.threshold,
          i.supplier,
          i.updatedAt,
        ),
      ),
    );
  }

  if (count("staff") === 0) {
    const ins = db.prepare(
      "INSERT INTO staff (id,name,email,phone,role,shift,joined_at,active) VALUES (?,?,?,?,?,?,?,?)",
    );
    tx(() =>
      seed.staff.forEach((s) =>
        ins.run(
          s.id,
          s.name,
          s.email,
          s.phone,
          s.role,
          s.shift,
          s.joinedAt,
          s.active ? 1 : 0,
        ),
      ),
    );
  }

  if (count("orders") === 0) {
    const insOrder = db.prepare(
      "INSERT INTO orders (id,customer_id,customer_name,table_no,total,status,payment_status,source,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    );
    const insItem = db.prepare(
      "INSERT INTO order_items (id,order_id,menu_id,name,price,qty) VALUES (?,?,?,?,?,?)",
    );
    const insInv = db.prepare(
      "INSERT INTO invoices (id,order_id,table_no,customer,method,subtotal,tax,total,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    );
    tx(() => {
      seed.orders.forEach((o) => {
        insOrder.run(
          o.id,
          null,
          o.customer,
          o.table,
          o.total,
          o.status,
          o.paymentStatus,
          "pos",
          "",
          o.createdAt,
        );
        o.items.forEach((it) =>
          insItem.run(
            "oi_" + nanoid(8),
            o.id,
            it.id,
            it.name,
            it.price,
            it.qty,
          ),
        );
        const subtotal = o.total;
        const tax = +(subtotal * 0.08).toFixed(2);
        insInv.run(
          "INV-" + nanoid(6).toUpperCase(),
          o.id,
          o.table,
          o.customer,
          ["Cash", "Card", "Wallet"][Math.floor(Math.random() * 3)],
          subtotal,
          tax,
          +(subtotal + tax).toFixed(2),
          o.paymentStatus,
          o.createdAt,
        );
      });
    });
  }

  if (count("reservations") === 0) {
    const ins = db.prepare(
      "INSERT INTO reservations (id,customer_id,name,email,phone,date,time,party_size,table_no,status,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    const today = new Date();
    [
      {
        name: "J. Doe",
        email: "jd@example.com",
        phone: "+1 555 7001",
        off: 1,
        time: "19:00",
        size: 4,
        status: "confirmed",
      },
      {
        name: "A. Khan",
        email: "ak@example.com",
        phone: "+1 555 7002",
        off: 2,
        time: "20:30",
        size: 2,
        status: "pending",
      },
      {
        name: "L. Rossi",
        email: "lr@example.com",
        phone: "+1 555 7003",
        off: 3,
        time: "18:30",
        size: 6,
        status: "confirmed",
      },
    ].forEach((s) => {
      const d = new Date(today);
      d.setDate(d.getDate() + s.off);
      ins.run(
        "r_" + nanoid(8),
        null,
        s.name,
        s.email,
        s.phone,
        d.toISOString().slice(0, 10),
        s.time,
        s.size,
        null,
        s.status,
        "",
        new Date().toISOString(),
      );
    });
  }

  if (count("reviews") === 0) {
    const ins = db.prepare(
      "INSERT INTO reviews (id,customer_id,name,rating,comment,created_at) VALUES (?,?,?,?,?,?)",
    );
    [
      { name: "M. Park", rating: 5, comment: "Best truffle pasta in town!" },
      { name: "J. Doe", rating: 4, comment: "Great service and atmosphere." },
      {
        name: "L. Rossi",
        rating: 5,
        comment: "Authentic flavors, will be back.",
      },
    ].forEach((r) =>
      ins.run(
        "rv_" + nanoid(8),
        null,
        r.name,
        r.rating,
        r.comment,
        new Date().toISOString(),
      ),
    );
  }
}

export function fetchOrderWithItems(id) {
  const o = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!o) return null;
  const items = db
    .prepare(
      "SELECT id, menu_id AS menuId, name, price, qty FROM order_items WHERE order_id=?",
    )
    .all(id);
  return mapOrder(o, items);
}

export function mapOrder(o, items) {
  return {
    id: o.id,
    customerId: o.customer_id,
    customer: o.customer_name,
    table: o.table_no,
    items: items || [],
    total: o.total,
    status: o.status,
    paymentStatus: o.payment_status,
    source: o.source,
    notes: o.notes,
    createdAt: o.created_at,
  };
}
