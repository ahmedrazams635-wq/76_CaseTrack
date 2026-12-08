import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Env } from '../config/env';
import type { Role } from '../domain/constants';
import { forbidden, unauthorized } from '../domain/errors';
import { Action, Actor, can } from '../domain/permissions';
import { readCookie } from '../domain/security';
import { User } from '../models';

export const COOKIE = 'casetrack_token';

export function issueSession(res: Response, env: Env, user: { _id: unknown; tokenVersion: number }) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresInSeconds });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: env.cookieSecure, maxAge: env.jwtExpiresInSeconds * 1000, path: '/' });
  return token;
}

/** The user is reloaded on every request so deactivation, role changes and logout apply immediately. */
export function authenticate(env: Env): RequestHandler {
  return (req, _res, next) => {
    (async () => {
      const header = req.headers.authorization;
      const token = header?.startsWith('Bearer ') ? header.slice(7) : readCookie(req.headers.cookie, COOKIE);
      if (!token) throw unauthorized();
      let payload: jwt.JwtPayload;
      try {
        payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
      } catch {
        throw unauthorized('Session expired or invalid');
      }
      const user = await User.findById(payload.sub).lean();
      if (!user || !user.active || user.tokenVersion !== payload.v) throw unauthorized('Session expired or invalid');
      (req as AuthedRequest).actor = { id: String(user._id), role: user.role as Role, name: user.name, email: user.email };
      next();
    })().catch(next);
  };
}

export type AuthedRequest = Request & { actor: Actor & { name: string; email: string } };
export const actorOf = (req: Request) => (req as AuthedRequest).actor;

export function allow(action: Action): RequestHandler {
  return (req, _res, next) => next(can(actorOf(req), action) ? undefined : forbidden());
}
