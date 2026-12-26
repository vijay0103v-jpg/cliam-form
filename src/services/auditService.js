import { db, collection, addDoc, serverTimestamp } from './firebase';

/**
 * Writes an immutable audit log entry to Firestore.
 * Called on all admin actions: approve, reject, delete claims, edit users.
 *
 * @param {object} params
 * @param {string} params.action - e.g. 'claim_approved', 'claim_rejected', 'user_updated', 'claim_deleted'
 * @param {string} params.actorId - UID of the user performing the action
 * @param {string} params.actorName - Display name of the actor
 * @param {string} params.actorRole - 'admin' | 'manager'
 * @param {object} params.details - Additional context (claimId, targetUserId, comment, etc.)
 */
export async function writeAuditLog({ action, actorId, actorName, actorRole, details = {} }) {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action,
      actorId,
      actorName: actorName || 'Unknown',
      actorRole: actorRole || 'admin',
      details,
      timestamp: serverTimestamp(),
      // ISO string fallback for immediate reads before server timestamp resolves
      timestampISO: new Date().toISOString(),
    });
  } catch (err) {
    // Audit logs should never crash the main flow — log silently
    console.error('[AuditService] Failed to write audit log:', err);
  }
}

/**
 * Convenience wrappers for common actions.
 */
export const auditActions = {
  CLAIM_APPROVED: 'claim_approved',
  CLAIM_REJECTED: 'claim_rejected',
  CLAIM_DELETED:  'claim_deleted',
  CLAIM_EDITED:   'claim_edited',
  USER_UPDATED:   'user_updated',
  TRIP_FLAGGED:   'trip_flagged',
  BULK_APPROVED:  'bulk_approved',
  BULK_REJECTED:  'bulk_rejected',
};
