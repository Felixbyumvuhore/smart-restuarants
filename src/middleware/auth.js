import jwt from 'jsonwebtoken'

export function signToken(user, kind = 'staff') {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role || kind, kind },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  )
}

function readToken(req) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return null
  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return null
  }
}

export function requireAuth(req, _res, next) {
  const payload = readToken(req)
  if (!payload) {
    const err = new Error('Unauthorized')
    err.status = 401
    return next(err)
  }
  req.user = payload
  next()
}

export function requireStaff(req, _res, next) {
  const payload = readToken(req)
  if (!payload || payload.kind === 'customer') {
    const err = new Error('Staff access required')
    err.status = 403
    return next(err)
  }
  req.user = payload
  next()
}

export function requireCustomer(req, _res, next) {
  const payload = readToken(req)
  if (!payload || payload.kind !== 'customer') {
    const err = new Error('Customer login required')
    err.status = 401
    return next(err)
  }
  req.user = payload
  next()
}

export function optionalAuth(req, _res, next) {
  const payload = readToken(req)
  if (payload) req.user = payload
  next()
}

