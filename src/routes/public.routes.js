import { Router } from 'express'
import { db, fetchOrderWithItems } from '../db.js'

const router = Router()

// Public menu (only available)
router.get('/menu', (_req, res) => {
  const rows = db.prepare(
    'SELECT id,name,category,price,image,description FROM menu WHERE available=1 ORDER BY category, name',
  ).all()
  res.json(rows)
})

// Public order tracking (status only)
router.get('/track/:id', (req, res) => {
  const o = fetchOrderWithItems(req.params.id)
  if (!o) return res.status(404).json({ message: 'Order not found' })
  res.json({
    id: o.id, table: o.table, customer: o.customer,
    status: o.status, paymentStatus: o.paymentStatus,
    items: o.items.map((i) => ({ name: i.name, qty: i.qty })),
    total: o.total, createdAt: o.createdAt,
  })
})

// Public stats for hero section
router.get('/stats', (_req, res) => {
  const menu = db.prepare('SELECT COUNT(*) AS c FROM menu WHERE available=1').get().c
  const reviews = db.prepare('SELECT COUNT(*) AS c, COALESCE(AVG(rating),0) AS avg FROM reviews').get()
  res.json({
    dishes: menu,
    reviews: reviews.c,
    rating: +reviews.avg.toFixed(1),
  })
})

export default router
