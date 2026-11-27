const db = require('../db_operation');
const { createUserId, hashPassword, checkPassword } = require('../utils/security');
const { asyncHandler, httpError } = require('../middleware/errorHandler');

// Never send the password hash to the browser
const publicUser = (user) => ({ userId: user.userId, name: user.name, email: user.email });

const isText = (value) => typeof value === 'string' && value.trim() !== '';

// POST /api/auth/signup
exports.signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (![name, email, password].every(isText)) {
    throw httpError(400, 'name, email and password are required');
  }
  if (await db.findUserByEmail(email.trim())) {
    throw httpError(409, 'This email is already registered');
  }

  const user = await db.createUser({
    userId: createUserId(),
    name: name.trim(),
    email: email.trim(),
    password: await hashPassword(password),
  });
  res.status(201).json(publicUser(user));
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (![email, password].every(isText)) {
    throw httpError(400, 'email and password are required');
  }

  const user = await db.findUserByEmail(email.trim());
  if (!user || !(await checkPassword(password, user.password))) {
    throw httpError(401, 'Wrong email or password');
  }
  res.json(publicUser(user));
});

// GET /api/auth/me
exports.me = (req, res) => {
  res.json(publicUser(req.user));
};