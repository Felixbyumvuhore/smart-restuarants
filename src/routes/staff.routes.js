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
  email: z.string().email(),
  phone: z.string().min(1),
  role: z.string().min(1),
  shift: z.string().min(1),
  active: z.boolean().optional().default(true),
})

function map(r) {
  return {
    id: r.id, name: r.name, email: r.email, phone: r.phone,
    role: r.role, shift: r.shift, joinedAt: r.joined_at, active: !!r.active,
  }
}

router.get('/', requireStaff, (_req, res) => {
  res.json(db.prepare('SELECT * FROM staff ORDER BY name').all().map(map))
})

router.post('/', requireStaff, validate(baseSchema), asyncHandler(async (req, res) => {
  const id = 'st_' + nanoid(8)
  const s = req.body
  const joined = new Date().toISOString()
  db.prepare('INSERT INTO staff (id,name,email,phone,role,shift,joined_at,active) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, s.name, s.email, s.phone, s.role, s.shift, joined, s.active ? 1 : 0)
  res.status(201).json({ id, ...s, joinedAt: joined })
}))

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM staff WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const next = { ...cur, ...req.body }
  const active = typeof next.active === 'boolean' ? (next.active ? 1 : 0) : next.active
  db.prepare('UPDATE staff SET name=?,email=?,phone=?,role=?,shift=?,active=? WHERE id=?')
    .run(next.name, next.email, next.phone, next.role, next.shift, active, req.params.id)
  res.json(map(db.prepare('SELECT * FROM staff WHERE id=?').get(req.params.id)))
}))

router.delete('/:id', requireStaff, (req, res) => {
  const r = db.prepare('DELETE FROM staff WHERE id=?').run(req.params.id)
  if (!r.changes) return res.status(404).json({ message: 'Not found' })
  res.status(204).end()
})

export default router
