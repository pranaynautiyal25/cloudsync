const db = require('../db_operation');
const { asyncHandler, httpError } = require('./errorHandler');

// Simple auth: the user id comes from the 'x-user-id' header,
// or from '?userId=' (EventSource cannot set headers)
module.exports = asyncHandler(async (req, res, next) => {
  const userId = req.get('x-user-id') || req.query.userId;
  const user = typeof userId === 'string' ? await db.findUserById(userId) : null;
  if (!user) throw httpError(401, 'Not logged in');

  req.user = user;
  next();
});