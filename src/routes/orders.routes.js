import { Router } from 'express'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db, fetchOrderWithItems, mapOrder, tx } from '../db.js'
import { requireStaff, optionalAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

const orderItem = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().nonnegative(),
  qty: z.number().int().positive(),
})

const createSchema = z.object({
  table: z.string().min(1),
  customer: z.string().min(1),
  items: z.array(orderItem).min(1),
  notes: z.string().optional().default(''),
  source: z.string().optional().default('pos'),
})

const statusEnum = z.enum(['pending', 'preparing', 'ready', 'served', 'cancelled'])
const payEnum = z.enum(['unpaid', 'paid', 'refunded'])

function listOrders() {
  const orders = db.prepare('SELECT * FROM orders ORDER BY datetime(created_at) DESC').all()
  const itemsByOrder = new Map()
  db.prepare('SELECT order_id, id, menu_id AS menuId, name, price, qty FROM order_items').all()
    .forEach((it) => {
      const arr = itemsByOrder.get(it.order_id) || []
      arr.push({ id: it.id, menuId: it.menuId, name: it.name, price: it.price, qty: it.qty })
      itemsByOrder.set(it.order_id, arr)
    })
  return orders.map((o) => mapOrder(o, itemsByOrder.get(o.id) || []))
}

router.get('/', requireStaff, (_req, res) => res.json(listOrders()))

router.get('/:id', optionalAuth, (req, res) => {
  const o = fetchOrderWithItems(req.params.id)
  if (!o) return res.status(404).json({ message: 'Not found' })
  res.json(o)
})

router.post('/', optionalAuth, validate(createSchema), asyncHandler(async (req, res) => {
  const { table, customer, items, notes, source } = req.body
  const total = +items.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2)
  const orderId = 'ORD-' + Date.now().toString().slice(-6) + '-' + nanoid(3).toUpperCase()
  const customerId = req.user?.kind === 'customer' ? req.user.sub : null
  const createdAt = new Date().toISOString()

  const tx2 = () => {
    db.prepare(
      'INSERT INTO orders (id,customer_id,customer_name,table_no,total,status,payment_status,source,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(orderId, customerId, customer, table, total, 'pending', 'unpaid', source || 'pos', notes || '', createdAt)
    const insI = db.prepare('INSERT INTO order_items (id,order_id,menu_id,name,price,qty) VALUES (?,?,?,?,?,?)')
    items.forEach((it) => insI.run('oi_' + nanoid(8), orderId, it.id, it.name, it.price, it.qty))

    const subtotal = total
    const tax2 = +(subtotal * 0.08).toFixed(2)
    db.prepare(
      'INSERT INTO invoices (id,order_id,table_no,customer,method,subtotal,tax,total,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run('INV-' + nanoid(6).toUpperCase(), orderId, table, customer, 'Cash', subtotal, tax2, +(subtotal + tax2).toFixed(2), 'unpaid', createdAt)
  }
  tx(tx2)

  res.status(201).json(fetchOrderWithItems(orderId))
}))

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const patch = req.body
  if (patch.status) statusEnum.parse(patch.status)
  if (patch.paymentStatus) payEnum.parse(patch.paymentStatus)
  db.prepare('UPDATE orders SET status=?, payment_status=?, notes=? WHERE id=?').run(
    patch.status || cur.status,
    patch.paymentStatus || cur.payment_status,
    patch.notes ?? cur.notes,
    req.params.id,
  )
  if (patch.paymentStatus) {
    db.prepare('UPDATE invoices SET status=? WHERE order_id=?').run(patch.paymentStatus, req.params.id)
  }
  res.json(fetchOrderWithItems(req.params.id))
}))

router.delete('/:id', requireStaff, (req, res) => {
  const r = db.prepare('DELETE FROM orders WHERE id=?').run(req.params.id)
  if (!r.changes) return res.status(404).json({ message: 'Not found' })
  res.status(204).end()
})

export default router
