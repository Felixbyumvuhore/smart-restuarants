import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db } from '../db.js'
import { signToken, requireCustomer } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  phone: z.string().optional().default(''),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
})

router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
  const { email, password, name, phone } = req.body
  const existing = db.prepare('SELECT id FROM customers WHERE LOWER(email)=LOWER(?)').get(email)
  if (existing) {
    const err = new Error('Email already registered'); err.status = 409; throw err
  }
  const id = 'c_' + nanoid(8)
  const hash = bcrypt.hashSync(password, 10)
  db.prepare('INSERT INTO customers (id,email,password_hash,name,phone,created_at) VALUES (?,?,?,?,?,?)')
    .run(id, email, hash, name, phone || '', new Date().toISOString())
  const token = signToken({ id, email, role: 'customer' }, 'customer')
  res.status(201).json({ token, customer: { id, email, name, phone } })
}))

router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const c = db.prepare('SELECT * FROM customers WHERE LOWER(email)=LOWER(?)').get(email)
  if (!c || !bcrypt.compareSync(password, c.password_hash)) {
    const err = new Error('Invalid email or password'); err.status = 401; throw err
  }
  const token = signToken({ id: c.id, email: c.email, role: 'customer' }, 'customer')
  res.json({ token, customer: { id: c.id, email: c.email, name: c.name, phone: c.phone } })
}))

router.get('/me', requireCustomer, (req, res) => {
  const c = db.prepare('SELECT id,email,name,phone,created_at FROM customers WHERE id=?').get(req.user.sub)
  if (!c) return res.status(404).json({ message: 'Not found' })
  res.json({ ...c, createdAt: c.created_at })
})

router.get('/me/orders', requireCustomer, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY datetime(created_at) DESC').all(req.user.sub)
  const itemStmt = db.prepare('SELECT name, qty, price FROM order_items WHERE order_id=?')
  res.json(orders.map((o) => ({
    id: o.id, table: o.table_no, total: o.total, status: o.status,
    paymentStatus: o.payment_status, createdAt: o.created_at,
    items: itemStmt.all(o.id),
  })))
})

router.get('/me/reservations', requireCustomer, (req, res) => {
  const rows = db.prepare('SELECT * FROM reservations WHERE customer_id=? ORDER BY date DESC, time DESC').all(req.user.sub)
  res.json(rows.map((r) => ({
    id: r.id, name: r.name, email: r.email, phone: r.phone, date: r.date, time: r.time,
    partySize: r.party_size, table: r.table_no, status: r.status, notes: r.notes, createdAt: r.created_at,
  })))
})

export default router
