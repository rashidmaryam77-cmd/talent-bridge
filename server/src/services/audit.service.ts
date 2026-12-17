import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

const auditSelect = {
  audit_id: true,
  actor_type: true,
  actor_user_id: true,
  action: true,
  target_type: true,
  target_id: true,
  created_at: true,
  details: true,
  users: { select: { name: true } },
} as const satisfies Prisma.audit_eventsSelect;

const applicationActions = ['APPLICATION_SUBMITTED', 'APPLICATION_WITHDRAWN', 'APPLICATION_STATUS_UPDATED'] as const;
const applicationStatuses = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Offer Extended',
  'Hired',
  'Rejected',
  'Withdrawn',
];

function isApplicationStatus(value: unknown): value is string {
  return typeof value === 'string' && applicationStatuses.includes(value);
}

function readTransition(action: string, details: string | null) {
  if (!details || !applicationActions.some((allowed) => allowed === action)) return null;
  try {
    const stored: unknown = JSON.parse(details);
    if (!stored || typeof stored !== 'object' || !('previousStatus' in stored) || !('newStatus' in stored)) return null;
    const { previousStatus, newStatus } = stored;
    return (previousStatus === null || isApplicationStatus(previousStatus)) &&
      isApplicationStatus(newStatus)
      ? { previousStatus, newStatus }
      : null;
  } catch {
    return null;
  }
}

function mapAuditEvent(event: Prisma.audit_eventsGetPayload<{ select: typeof auditSelect }>) {
  return {
    id: `audit-${event.audit_id}`,
    auditId: event.audit_id,
    actorType: event.actor_type,
    actorUserId: event.actor_user_id,
    actorName: event.users?.name ?? null,
    action: event.action,
    targetType: event.target_type,
    targetId: event.target_id,
    createdAt: event.created_at.toISOString(),
    transition: readTransition(event.action, event.details),
  };
}

export type AdminAuditEventDto = ReturnType<typeof mapAuditEvent>;

export async function listAuditEvents(limit: number, before?: number, search?: string) {
  const rows = await prisma.audit_events.findMany({
    select: auditSelect,
    where: search ? { OR: [
      { action: { contains: search } },
      { target_type: { contains: search } },
      { actor_type: { contains: search } },
      { users: { is: { name: { contains: search } } } },
    ] } : undefined,
    orderBy: [{ created_at: 'desc' }, { audit_id: 'desc' }],
    ...(before === undefined ? {} : { cursor: { audit_id: before }, skip: 1 }),
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  return {
    events: page.map(mapAuditEvent),
    nextCursor: rows.length > limit ? page.at(-1)!.audit_id : null,
  };
}

export function recordApplicationAuditEvent(
  tx: Prisma.TransactionClient,
  userId: number,
  applicationId: number,
  action: typeof applicationActions[number],
  previousStatus: string | null,
  newStatus: string
) {
  // Unexpected legacy values stay in status history rather than audit metadata.
  const details = (previousStatus === null || isApplicationStatus(previousStatus)) &&
    isApplicationStatus(newStatus)
    ? JSON.stringify({ previousStatus, newStatus })
    : undefined;

  return tx.audit_events.create({
    data: {
      actor_type: 'USER',
      actor_user_id: userId,
      action,
      target_type: 'application',
      target_id: applicationId,
      details,
    },
  });
}
