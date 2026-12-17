import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function register({ email, password, firstName, lastName, companyName }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, 'Un compte existe déjà avec cet email');

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await prisma.$transaction(async (tx) => {
    let company = null;
    if (companyName) {
      company = await tx.company.create({ data: { name: companyName, email } });
    }
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'ADMIN',
        companyId: company?.id ?? null,
      },
    });
    return { user, company };
  });

  await auditLog({
    userId: result.user.id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: result.user.id,
    details: { email },
  });

  const token = signToken(result.user);
  return { token, user: sanitize(result.user) };
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) throw new HttpError(401, 'Identifiants invalides');
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new HttpError(401, 'Identifiants invalides');

  await auditLog({ userId: user.id, action: 'USER_LOGIN', entityType: 'User', entityId: user.id });
  return { token: signToken(user), user: sanitize(user) };
}

export async function me(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { company: true } });
  if (!user) throw new HttpError(404, 'Utilisateur introuvable');
  return sanitize(user);
}

export async function forgotPassword({ email }) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Réponse neutre pour éviter l'énumération.
  if (!user) return { ok: true };

  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1h
  await prisma.passwordResetToken.create({ data: { userId: user.id, token, expiresAt } });

  // L'envoi réel est délégué au module email. On retourne le token en dev pour faciliter les tests.
  return { ok: true, resetToken: env.nodeEnv !== 'production' ? token : undefined };
}

export async function resetPassword({ token, password }) {
  const record = await prisma.passwordResetToken.findUnique({ where: { token } });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new HttpError(400, 'Token invalide ou expiré');
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);
  await auditLog({ userId: record.userId, action: 'PASSWORD_RESET', entityType: 'User', entityId: record.userId });
  return { ok: true };
}

function sanitize(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}
