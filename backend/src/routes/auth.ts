import { Router } from 'express';
import type { Env } from '../config/env';
import { AppError, conflict, forbidden, unauthorized } from '../domain/errors';
import { loginSchema, registerSchema, userCreateSchema, userUpdateSchema } from '../domain/schemas';
import { createRateLimiter, hashPassword, verifyPassword } from '../domain/security';
import { validate } from '../domain/validation';
import { allOf, enumParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { ROLES } from '../domain/constants';
import { actorOf, allow, authenticate, COOKIE, issueSession } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { User } from '../models';
import { notFound, badRequest } from '../domain/errors';

const publicUser = (u: any) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, active: u.active, hourlyRateCents: u.hourlyRateCents });

export function authRoutes(env: Env) {
  const router = Router();
  const loginLimiter = createRateLimiter(8, 15 * 60_000);
  const registerLimiter = createRateLimiter(20, 60 * 60_000);

  // Self-registration creates an inactive assistant. An administrator approves it and sets the role.
  router.post('/register', wrap(async (req, res) => {
    if (!registerLimiter.allow(req.ip ?? 'unknown')) throw new AppError(429, 'Too many registrations. Try again later.');
    const data = validate(registerSchema, req.body);
    if (await User.exists({ email: data.email })) throw conflict('An account with that email already exists');
    await User.create({ name: data.name, email: data.email, passwordHash: await hashPassword(data.password), role: 'assistant', active: false });
    res.status(201).json({ message: 'Registration received. An administrator must activate your account.' });
  }));

  const dummyHash = hashPassword('timing-equaliser-Password1');
  router.post('/login', wrap(async (req, res) => {
    const data = validate(loginSchema, req.body);
    const key = `${req.ip}:${data.email}`;
    if (!loginLimiter.allow(key)) throw new AppError(429, 'Too many login attempts. Try again in 15 minutes.');
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    const ok = await verifyPassword(data.password, user?.passwordHash ?? (await dummyHash));
    if (!user || !ok) throw unauthorized('Invalid email or password');
    if (!user.active) throw forbidden('This account is awaiting activation or has been disabled');
    loginLimiter.reset(key);
    const token = issueSession(res, env, user);
    res.json({ token, user: publicUser(user) });
  }));

  router.get('/me', authenticate(env), wrap(async (req, res) => {
    res.json({ user: publicUser(await User.findById(actorOf(req).id).lean()) });
  }));

  router.post('/logout', authenticate(env), wrap(async (req, res) => {
    await User.updateOne({ _id: actorOf(req).id }, { $inc: { tokenVersion: 1 } });
    res.clearCookie(COOKIE, { path: '/' }).status(204).end();
  }));

  return router;
}

export function userRoutes() {
  const router = Router();

  // Staff directory for assignment pickers: no emails or rates.
  router.get('/staff', wrap(async (_req, res) => {
    const staff = await User.find({ active: true }).select('name role').sort('name').lean();
    res.json({ items: staff.map((u) => ({ id: String(u._id), name: u.name, role: u.role })) });
  }));

  router.get('/', allow('user:manage'), wrap(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);
    const role = enumParam(req.query, 'role', ROLES);
    const filter = allOf(role ? { role } : null, searchFilter(req.query.search, ['name', 'email']));
    const [users, total] = await Promise.all([User.find(filter).sort('name').skip(skip).limit(limit).lean(), User.countDocuments(filter)]);
    res.json(paginated(users.map(publicUser), total, page, limit));
  }));

  router.post('/', allow('user:manage'), wrap(async (req, res) => {
    const { password, ...data } = validate(userCreateSchema, req.body);
    if (await User.exists({ email: data.email })) throw conflict('An account with that email already exists');
    const user = await User.create({ ...data, passwordHash: await hashPassword(password), active: true });
    res.status(201).json(publicUser(user));
  }));

  router.patch('/:id', allow('user:manage'), wrap(async (req, res) => {
    const id = checkId(req.params.id);
    const data = validate(userUpdateSchema, req.body, { partial: true });
    if (id === actorOf(req).id && (data.active === false || (data.role && data.role !== 'administrator'))) {
      throw badRequest('You cannot deactivate or demote your own account');
    }
    const user = await User.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!user) throw notFound('User');
    res.json(publicUser(user));
  }));

  return router;
}
