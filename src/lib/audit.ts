import { prisma } from '@/lib/prisma';

export interface RecordAuditParams {
  userId?: string | null;
  userName: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'EXPORT' | 'LOGIN';
  entityType: string;
  entityId?: string | null;
  summary: string;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        userName: params.userName,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId || null,
        summary: params.summary,
      },
    });
  } catch (err) {
    console.error('Failed to record audit log:', err);
  }
}
