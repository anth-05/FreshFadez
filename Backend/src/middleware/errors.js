export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  // Only messages we wrote ourselves (ApiError) go to the visitor. Anything else could give away
  // how the database is built or what is in it, so that stays in the server log.
  if (!(err instanceof ApiError)) {
    if (status >= 500) console.error(err);
    return res.status(status).json({ error: status >= 500 ? 'Server error' : 'Invalid request' });
  }
  res.status(status).json({ error: err.message, ...(err.details && { details: err.details }) });
}
