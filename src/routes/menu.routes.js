import { Router } from 'express'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db } from '../db.js'
import { requireStaff } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

const baseSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  price: z.number().positive(),
  image: z.string().optional().default(''),
  description: z.string().optional().default(''),
  available: z.boolean().optional().default(true),
})

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT id,name,category,price,image,description,available FROM menu ORDER BY category, name').all()
  res.json(rows.map((r) => ({ ...r, available: !!r.available })))
})

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT id,name,category,price,image,description,available FROM menu WHERE id=?').get(req.params.id)
  if (!row) return res.status(404).json({ message: 'Not found' })
  res.json({ ...row, available: !!row.available })
})

router.post('/', requireStaff, validate(baseSchema), asyncHandler(async (req, res) => {
  const id = 'm_' + nanoid(8)
  const m = req.body
  db.prepare('INSERT INTO menu (id,name,category,price,image,description,available) VALUES (?,?,?,?,?,?,?)')
    .run(id, m.name, m.category, m.price, m.image || '', m.description || '', m.available ? 1 : 0)
  res.status(201).json({ id, ...m })
}))

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM menu WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const next = { ...cur, ...req.body }
  db.prepare('UPDATE menu SET name=?,category=?,price=?,image=?,description=?,available=? WHERE id=?').run(
    next.name, next.category, next.price, next.image || '', next.description || '',
    (typeof next.available === 'boolean' ? (next.available ? 1 : 0) : next.available), req.params.id,
  )
  res.json({ ...next, available: !!next.available })
}))

router.delete('/:id', requireStaff, (req, res) => {
  const r = db.prepare('DELETE FROM menu WHERE id=?').run(req.params.id)
  if (!r.changes) return res.status(404).json({ message: 'Not found' })
  res.status(204).end()
})

export default router
