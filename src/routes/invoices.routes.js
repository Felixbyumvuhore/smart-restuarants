import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { requireStaff } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

function map(r) {
  return {
    id: r.id,
    orderId: r.order_id,
    table: r.table_no,
    customer: r.customer,
    method: r.method,
    subtotal: r.subtotal,
    tax: r.tax,
    total: r.total,
    status: r.status,
    createdAt: r.created_at,
  }
}

router.get('/', requireStaff, (_req, res) => {
  const rows = db.prepare('SELECT * FROM invoices ORDER BY datetime(created_at) DESC').all()
  res.json(rows.map(map))
})

router.get('/:id', requireStaff, (req, res) => {
  const r = db.prepare('SELECT * FROM invoices WHERE id=?').get(req.params.id)
  if (!r) return res.status(404).json({ message: 'Not found' })
  res.json(map(r))
})

const patchSchema = z.object({
  status: z.enum(['unpaid', 'paid', 'refunded']).optional(),
  method: z.string().optional(),
})

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM invoices WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const body = patchSchema.parse(req.body)
  db.prepare('UPDATE invoices SET status=?, method=? WHERE id=?').run(
    body.status || cur.status,
    body.method || cur.method,
    req.params.id,
  )
  if (body.status) db.prepare('UPDATE orders SET payment_status=? WHERE id=?').run(body.status, cur.order_id)
  res.json(map(db.prepare('SELECT * FROM invoices WHERE id=?').get(req.params.id)))
}))

export default router
