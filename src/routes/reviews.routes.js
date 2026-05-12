import { Router } from 'express'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db } from '../db.js'
import { optionalAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { asyncHandler } from '../middleware/error.js'

const router = Router()

const createSchema = z.object({
  name: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(2).max(500),
})

function map(r) {
  return { id: r.id, customerId: r.customer_id, name: r.name, rating: r.rating, comment: r.comment, createdAt: r.created_at }
}

router.get('/', (_req, res) => {
  res.json(db.prepare('SELECT * FROM reviews ORDER BY datetime(created_at) DESC LIMIT 100').all().map(map))
})

router.post('/', optionalAuth, validate(createSchema), asyncHandler(async (req, res) => {
  const { name, rating, comment } = req.body
  const id = 'rv_' + nanoid(8)
  const customerId = req.user?.kind === 'customer' ? req.user.sub : null
  db.prepare('INSERT INTO reviews (id,customer_id,name,rating,comment,created_at) VALUES (?,?,?,?,?,?)')
    .run(id, customerId, name, rating, comment, new Date().toISOString())
  res.status(201).json(map(db.prepare('SELECT * FROM reviews WHERE id=?').get(id)))
}))

export default router
