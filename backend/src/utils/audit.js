import { prisma } from '../config/prisma.js';

/**
 * Journalise une action métier (RG10, traçabilité).
 */
export async function auditLog({
  userId = null,
  campaignId = null,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
}) {
  try {
    return await prisma.auditLog.create({
      data: {
        userId,
        campaignId,
        action,
        entityType,
        entityId,
        details,
        ipAddress,
      },
    });
  } catch (err) {
    // La journalisation ne doit pas bloquer le flux principal.
    console.error('[audit] failed to write audit log', err.message);
    return null;
  }
}
