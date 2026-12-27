export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status || 500;
  if (status >= 500) console.error(err);

  const message = status >= 500 ? 'Internal server error' : err.message;
  res.status(status).json({ message });
}
