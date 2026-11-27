// Make an error that carries a status code
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Lets async route handlers throw errors (Express 4 does not catch them by itself)
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Last middleware: every error becomes { error: 'message' }
function errorHandler(err, req, res, next) {
  if (res.headersSent) return res.end(); // an SSE stream was already open
  if (err.code === 11000) return res.status(409).json({ error: 'Already exists' }); // duplicate key
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
}

module.exports = { httpError, asyncHandler, errorHandler };