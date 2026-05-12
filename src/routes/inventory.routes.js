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
  sku: z.string().min(1),
  unit: z.string().min(1),
  stock: z.number().nonnegative(),
  threshold: z.number().nonnegative(),
  supplier: z.string().min(1),
})

function map(r) {
  return { ...r, updatedAt: r.updated_at }
}

router.get('/', requireStaff, (_req, res) => {
  const rows = db.prepare('SELECT id,name,sku,unit,stock,threshold,supplier,updated_at FROM inventory ORDER BY name').all()
  res.json(rows.map(map))
})

router.post('/', requireStaff, validate(baseSchema), asyncHandler(async (req, res) => {
  const id = 'inv_' + nanoid(8)
  const i = req.body
  const updated_at = new Date().toISOString()
  db.prepare('INSERT INTO inventory (id,name,sku,unit,stock,threshold,supplier,updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, i.name, i.sku, i.unit, i.stock, i.threshold, i.supplier, updated_at)
  res.status(201).json({ id, ...i, updatedAt: updated_at })
}))

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM inventory WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const next = { ...cur, ...req.body, updated_at: new Date().toISOString() }
  db.prepare('UPDATE inventory SET name=?,sku=?,unit=?,stock=?,threshold=?,supplier=?,updated_at=? WHERE id=?')
    .run(next.name, next.sku, next.unit, next.stock, next.threshold, next.supplier, next.updated_at, req.params.id)
  res.json(map(db.prepare('SELECT * FROM inventory WHERE id=?').get(req.params.id)))
}))

router.delete('/:id', requireStaff, (req, res) => {
  const r = db.prepare('DELETE FROM inventory WHERE id=?').run(req.params.id)
  if (!r.changes) return res.status(404).json({ message: 'Not found' })
  res.status(204).end()
})

export default router
