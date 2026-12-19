import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { UserRole } from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  parseProfileSummaryMetadata,
  serializeProfileSummaryMetadata,
  type NotificationPreferences,
} from '../utils/profileMetadata.js';
import type { UpdateNotificationPreferencesInput } from '../validators/notifications.validator.js';
import { ensureJobSeekerProfileId } from './profile.service.js';

export interface NotificationDto {
  id: string;
  notificationId: number;
  title: string;
  message: string;
  timestamp: string;
  unread: boolean;
  targetRoute: string;
  eventType: string;
}

function parseNotificationIdParam(rawId: string): number {
  const normalized = rawId.trim().replace(/^notif-/i, '');
  const numeric = Number(normalized);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new AppError('Invalid notification identifier.', 400);
  }
  return numeric;
}

function formatRelativeTime(createdAt: Date): string {
  const diffMs = Math.max(0, Date.now() - createdAt.getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return createdAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function mapNotificationMeta(
  eventType: string,
  role: UserRole
): { title: string; targetRoute: string } {
  const upper = eventType.trim().toUpperCase();

  if (role === 'EMPLOYER') {
    if (upper === 'APPLICATION_SUBMITTED') {
      return {
        title: 'New Candidate Application',
        targetRoute: 'applicants',
      };
    }
    if (upper === 'INTERVIEW_SCHEDULED') {
      return {
        title: 'Interview Scheduled',
        targetRoute: 'recruitment-pipeline',
      };
    }
    return {
      title: 'Recruitment Update',
      targetRoute: 'overview',
    };
  }

  if (role === 'ADMIN') {
    return {
      title: 'Platform Governance Alert',
      targetRoute: 'overview',
    };
  }

  // JOB_SEEKER
  if (upper === 'APPLICATION_STATUS_UPDATED') {
    return {
      title: 'Application Status Updated',
      targetRoute: 'applications',
    };
  }
  if (upper === 'INTERVIEW_SCHEDULED') {
    return {
      title: 'Interview Scheduled',
      targetRoute: 'applications',
    };
  }
  if (upper === 'CV_PARSED') {
    return {
      title: 'CV Extraction Complete',
      targetRoute: 'cv',
    };
  }
  return {
    title: 'TalentBridge AI Update',
    targetRoute: 'recommended-jobs',
  };
}

function mapNotificationRow(
  row: {
    notification_id: number;
    event_type: string;
    message: string;
    is_read: number;
    created_at: Date;
  },
  role: UserRole
): NotificationDto {
  const meta = mapNotificationMeta(row.event_type, role);
  return {
    id: `notif-${row.notification_id}`,
    notificationId: row.notification_id,
    title: meta.title,
    message: row.message,
    timestamp: formatRelativeTime(row.created_at),
    unread: row.is_read === 0,
    targetRoute: meta.targetRoute,
    eventType: row.event_type,
  };
}

export async function listUserNotifications(
  userId: number,
  role: UserRole
): Promise<NotificationDto[]> {
  const rows = await prisma.notifications.findMany({
    where: { user_id: userId },
    orderBy: { created_at: 'desc' },
    take: 30,
  });

  return rows.map((row) => mapNotificationRow(row, role));
}

export async function markNotificationRead(
  userId: number,
  role: UserRole,
  rawNotificationId: string
): Promise<NotificationDto> {
  const notificationId = parseNotificationIdParam(rawNotificationId);

  const existing = await prisma.notifications.findFirst({
    where: {
      notification_id: notificationId,
      user_id: userId,
    },
  });

  if (!existing) {
    throw new AppError('Notification not found.', 404);
  }

  const updated = await prisma.notifications.update({
    where: { notification_id: notificationId },
    data: { is_read: 1 },
  });

  return mapNotificationRow(updated, role);
}

export async function markAllNotificationsRead(userId: number): Promise<number> {
  const result = await prisma.notifications.updateMany({
    where: {
      user_id: userId,
      is_read: 0,
    },
    data: { is_read: 1 },
  });

  return result.count;
}

export async function getNotificationPreferencesForSeeker(
  userId: number
): Promise<NotificationPreferences> {
  const profileId = await ensureJobSeekerProfileId(userId);
  const profile = await prisma.job_seeker_profiles.findUnique({
    where: { profile_id: profileId },
    select: { professional_summary: true },
  });
  const meta = parseProfileSummaryMetadata(profile?.professional_summary);
  return {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(meta.notificationPreferences ?? {}),
  };
}

export async function updateNotificationPreferencesForSeeker(
  userId: number,
  input: UpdateNotificationPreferencesInput
): Promise<NotificationPreferences> {
  const profileId = await ensureJobSeekerProfileId(userId);
  const profile = await prisma.job_seeker_profiles.findUnique({
    where: { profile_id: profileId },
    select: {
      professional_summary: true,
      location: true,
      preferred_job_type: true,
    },
  });

  const meta = parseProfileSummaryMetadata(
    profile?.professional_summary,
    undefined,
    profile?.location,
    profile?.preferred_job_type
  );

  const nextPreferences: NotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(meta.notificationPreferences ?? {}),
    ...(input.applicationStatusUpdates !== undefined
      ? { applicationStatusUpdates: input.applicationStatusUpdates }
      : {}),
    ...(input.newJobRecommendations !== undefined
      ? { newJobRecommendations: input.newJobRecommendations }
      : {}),
    ...(input.relevantJobAlerts !== undefined
      ? { relevantJobAlerts: input.relevantJobAlerts }
      : {}),
    ...(input.accountSecurityAlerts !== undefined
      ? { accountSecurityAlerts: input.accountSecurityAlerts }
      : {}),
  };

  await prisma.$transaction(async (tx) => {
    await tx.job_seeker_profiles.update({
      where: { profile_id: profileId },
      data: {
        professional_summary: serializeProfileSummaryMetadata({
          ...meta,
          notificationPreferences: nextPreferences,
        }),
        updated_at: new Date(),
      },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: userId,
        action: 'NOTIFICATION_PREFERENCES_UPDATED',
        target_type: 'job_seeker_profile',
        target_id: profileId,
      },
    });
  });

  return nextPreferences;
}

export async function shouldNotifyJobSeeker(
  tx: Prisma.TransactionClient,
  userId: number,
  preferenceKey: keyof NotificationPreferences
): Promise<boolean> {
  const profile = await tx.job_seeker_profiles.findUnique({
    where: { user_id: userId },
    select: { professional_summary: true },
  });
  if (!profile) return true;
  const meta = parseProfileSummaryMetadata(profile.professional_summary);
  return meta.notificationPreferences?.[preferenceKey] ?? true;
}
