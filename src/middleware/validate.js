export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source])
  if (!result.success) {
    const err = new Error('Validation failed')
    err.status = 400
    err.issues = result.error.issues
    return next(err)
  }
  req[source] = result.data
  next()
}
