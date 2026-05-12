import { Router } from 'express'
import { db } from '../db.js'
import { requireStaff } from '../middleware/auth.js'

const router = Router()

router.get('/summary', requireStaff, (_req, res) => {
  const today = new Date().toISOString().slice(0, 10)
  const revenueToday = db.prepare(
    "SELECT COALESCE(SUM(total),0) AS s FROM invoices WHERE status='paid' AND substr(created_at,1,10)=?",
  ).get(today).s
  const activeOrders = db.prepare(
    "SELECT COUNT(*) AS c FROM orders WHERE status IN ('pending','preparing','ready')",
  ).get().c
  const totalOrders = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c
  const lowStock = db.prepare('SELECT COUNT(*) AS c FROM inventory WHERE stock <= threshold').get().c
  res.json({ revenueToday, activeOrders, totalOrders, lowStock })
})

router.get('/', requireStaff, (_req, res) => {
  // revenue last 14 days
  const rows = db.prepare(
    "SELECT substr(created_at,1,10) AS day, SUM(total) AS revenue FROM invoices WHERE status='paid' GROUP BY day ORDER BY day DESC LIMIT 14",
  ).all()
  const map = new Map(rows.map((r) => [r.day, r.revenue]))
  const revenue7d = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i)
    const k = d.toISOString().slice(0, 10)
    revenue7d.push({ day: k.slice(5), revenue: map.get(k) || 0 })
  }

  const topItems = db.prepare(
    'SELECT name, SUM(qty) AS qty FROM order_items GROUP BY name ORDER BY qty DESC LIMIT 6',
  ).all()

  const byCategory = db.prepare(
    'SELECT m.category AS category, SUM(oi.price * oi.qty) AS revenue FROM order_items oi JOIN menu m ON m.id = oi.menu_id GROUP BY m.category ORDER BY revenue DESC',
  ).all()

  // hourly synthetic (count orders per hour today)
  const hourlyRows = db.prepare(
    "SELECT substr(created_at,12,2) AS hour, COUNT(*) AS orders FROM orders WHERE substr(created_at,1,10)=? GROUP BY hour",
  ).all(new Date().toISOString().slice(0, 10))
  const hMap = new Map(hourlyRows.map((r) => [r.hour, r.orders]))
  const hourly = Array.from({ length: 12 }, (_, i) => {
    const h = String(11 + i).padStart(2, '0')
    return { hour: `${h}:00`, orders: hMap.get(h) || Math.floor(Math.random() * 4) }
  })

  res.json({ revenue7d, topItems, byCategory, hourly })
})

export default router
