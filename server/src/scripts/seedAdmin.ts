import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { USER_ROLES } from '../types/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const adminSeedSchema = z.object({
  ADMIN_EMAIL: z
    .string()
    .trim()
    .email('ADMIN_EMAIL must be a valid email address.'),
  ADMIN_PASSWORD: z
    .string()
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters long.'),
  ADMIN_NAME: z.string().trim().min(2).max(150).default('Platform Administrator'),
});

async function seedAdmin(): Promise<void> {
  const parsed = adminSeedSchema.safeParse({
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_NAME: process.env.ADMIN_NAME || 'Platform Administrator',
  });

  if (!parsed.success) {
    console.error(
      '[seedAdmin] Missing or invalid environment variables. Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in server/.env or your shell environment.'
    );
    process.exitCode = 1;
    return;
  }

  const email = parsed.data.ADMIN_EMAIL.toLowerCase();
  const fullName = parsed.data.ADMIN_NAME;

  try {
    const existing = await prisma.users.findUnique({
      where: { email },
      select: { user_id: true, role: true },
    });

    if (existing) {
      console.log(
        `[seedAdmin] Account already exists for ${email} (role=${existing.role}). Skipping without modifying existing record.`
      );
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.ADMIN_PASSWORD, 12);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          name: fullName,
          email,
          password_hash: passwordHash,
          role: USER_ROLES.ADMIN,
          status: 'ACTIVE',
        },
        select: {
          user_id: true,
          name: true,
          email: true,
          role: true,
          status: true,
        },
      });

      await tx.audit_events.create({
        data: {
          actor_type: 'SYSTEM',
          action: 'ADMIN_SEEDED',
          target_type: 'user',
          target_id: user.user_id,
        },
      });
      return user;
    });

    console.log(
      `[seedAdmin] Created ADMIN account successfully (user_id=${created.user_id}, email=${created.email}). Password was hashed and is not logged.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

void seedAdmin();
