import { Router } from 'express'
import { db } from '../db.js'
import { requireStaff } from '../middleware/auth.js'

const router = Router()

const statusMap = { pending: 'queued', preparing: 'cooking', ready: 'ready' }

router.get('/', requireStaff, (_req, res) => {
  const orders = db.prepare(
    "SELECT * FROM orders WHERE status IN ('pending','preparing','ready') ORDER BY datetime(created_at) ASC",
  ).all()
  const itemStmt = db.prepare('SELECT name, qty FROM order_items WHERE order_id=?')
  res.json(
    orders.map((o) => ({
      id: o.id,
      table: o.table_no,
      customer: o.customer_name,
      status: o.status,
      kitchenStatus: statusMap[o.status] || 'queued',
      createdAt: o.created_at,
      items: itemStmt.all(o.id),
    })),
  )
})

export default router
