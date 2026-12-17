import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';

export function listActiveProfessionalFields() {
  return prisma.professional_fields.findMany({
    where: { status: 'ACTIVE' },
    select: { field_id: true, field_name: true },
    orderBy: { field_name: 'asc' },
  });
}

export async function resolveProfessionalField(
  tx: Prisma.TransactionClient,
  name: string,
  existingFieldIds: ReadonlySet<number> = new Set()
): Promise<number> {
  const field = await tx.professional_fields.findUnique({
    where: { field_name: name },
    select: { field_id: true, status: true },
  });
  if (!field || (field.status !== 'ACTIVE' && !existingFieldIds.has(field.field_id))) {
    throw new AppError('Select an active professional field from the catalog.', 400);
  }
  return field.field_id;
}
