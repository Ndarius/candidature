import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';

export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Authentification requise'));

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      return next(new HttpError(401, 'Compte invalide ou désactivé'));
    }
    req.user = { id: user.id, role: user.role, companyId: user.companyId, email: user.email };
    next();
  } catch {
    next(new HttpError(401, 'Token invalide ou expiré'));
  }
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Authentification requise'));
    if (roles.length && !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'Accès refusé'));
    }
    next();
  };
}
