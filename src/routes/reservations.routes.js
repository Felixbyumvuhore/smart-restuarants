import { Router } from 'express'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db } from '../db.js'
import { requireStaff, optionalAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  partySize: z.number().int().positive().max(50),
  notes: z.string().optional().default(''),
})

function map(r) {
  return {
    id: r.id, customerId: r.customer_id, name: r.name, email: r.email, phone: r.phone,
    date: r.date, time: r.time, partySize: r.party_size, table: r.table_no,
    status: r.status, notes: r.notes, createdAt: r.created_at,
  }
}

// Public: create reservation; staff: list/all
router.post('/', optionalAuth, validate(createSchema), asyncHandler(async (req, res) => {
  const { name, email, phone, date, time, partySize, notes } = req.body
  const id = 'r_' + nanoid(8)
  const customerId = req.user?.kind === 'customer' ? req.user.sub : null
  db.prepare(
    'INSERT INTO reservations (id,customer_id,name,email,phone,date,time,party_size,table_no,status,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
  ).run(id, customerId, name, email, phone, date, time, partySize, null, 'pending', notes || '', new Date().toISOString())
  res.status(201).json(map(db.prepare('SELECT * FROM reservations WHERE id=?').get(id)))
}))

router.get('/', requireStaff, (_req, res) => {
  res.json(db.prepare('SELECT * FROM reservations ORDER BY date DESC, time DESC').all().map(map))
})

const patchSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'seated', 'cancelled']).optional(),
  table: z.string().optional().nullable(),
  notes: z.string().optional(),
})

router.patch('/:id', requireStaff, asyncHandler(async (req, res) => {
  const cur = db.prepare('SELECT * FROM reservations WHERE id=?').get(req.params.id)
  if (!cur) return res.status(404).json({ message: 'Not found' })
  const body = patchSchema.parse(req.body)
  db.prepare('UPDATE reservations SET status=?, table_no=?, notes=? WHERE id=?').run(
    body.status || cur.status,
    body.table === undefined ? cur.table_no : body.table,
    body.notes ?? cur.notes,
    req.params.id,
  )
  res.json(map(db.prepare('SELECT * FROM reservations WHERE id=?').get(req.params.id)))
}))

router.delete('/:id', requireStaff, (req, res) => {
  const r = db.prepare('DELETE FROM reservations WHERE id=?').run(req.params.id)
  if (!r.changes) return res.status(404).json({ message: 'Not found' })
  res.status(204).end()
})

export default router
