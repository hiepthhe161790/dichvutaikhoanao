import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import AuditLog from '@/lib/models/AuditLog';
import User from '@/lib/models/User';

interface AuditLogChanges {
  field: string;
  oldValue: any;
  newValue: any;
}

interface LogActionParams {
  action: string;
  actor: string;
  actorRole: 'admin' | 'customer' | 'system' | 'staff' | 'seller';
  target: 'product' | 'account' | 'user' | 'order' | 'transaction' | 'service_order' | 'settings';
  targetId: string;
  changes?: AuditLogChanges[];
  ipAddress?: string;
  userAgent?: string;
  status?: 'success' | 'failed';
  description?: string;
}

const SYSTEM_OBJECT_ID = new mongoose.Types.ObjectId('000000000000000000000000');

function mapActionToEnum(action: string): 'create' | 'update' | 'delete' | 'send_email' | 'other' {
  const lower = action.toLowerCase();
  if (lower.includes('create') || lower.includes('buy') || lower.includes('deposit') || lower.includes('add')) {
    return 'create';
  }
  if (lower.includes('delete') || lower.includes('remove')) {
    return 'delete';
  }
  if (lower.includes('email')) {
    return 'send_email';
  }
  if (lower.includes('update') || lower.includes('refund') || lower.includes('approve') || lower.includes('reconcile') || lower.includes('webhook')) {
    return 'update';
  }
  return 'other';
}

function buildDescription(params: LogActionParams): string {
  if (params.description) return params.description;
  const changesText =
    params.changes && params.changes.length > 0
      ? ` (${params.changes.map((c) => `${c.field}: ${c.oldValue ?? '-'} → ${c.newValue ?? '-'}`).join(', ')})`
      : '';
  const statusSuffix = params.status === 'failed' ? ' [Thất bại]' : '';
  return `[${params.action}] Đối tượng ${params.target}#${params.targetId}${changesText}${statusSuffix}`;
}

/**
 * Helper to write a system audit log to MongoDB conforming to AuditLog schema.
 * Fail-safe: catches errors to avoid blocking core business logic.
 */
export async function logAction(params: LogActionParams): Promise<boolean> {
  try {
    await connectDB();

    let userId = SYSTEM_OBJECT_ID;
    let email = params.actorRole === 'system' ? 'system@tainguyen247.io.vn' : `${params.actor || 'unknown'}`;

    if (params.actor && mongoose.Types.ObjectId.isValid(params.actor)) {
      userId = new mongoose.Types.ObjectId(params.actor);
      const userDoc = await User.findById(userId).select('email').lean<{ email?: string }>();
      if (userDoc?.email) {
        email = userDoc.email;
      }
    }

    const log = new AuditLog({
      userId,
      email,
      role: params.actorRole,
      action: mapActionToEnum(params.action),
      resource: params.target,
      resourceId: params.targetId ? String(params.targetId) : undefined,
      description: buildDescription(params),
      ipAddress: params.ipAddress || '',
    });

    await log.save();
    return true;
  } catch (error) {
    console.error('[AuditLog] Failed to write audit log:', error);
    return false;
  }
}
