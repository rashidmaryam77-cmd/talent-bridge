import { prisma } from '../config/prisma.js';

export interface DatabaseHealthResult {
  engine: 'sqlite';
  connected: boolean;
  latencyMs: number;
  tablesDetected: number;
}

export async function checkDatabaseConnection(): Promise<DatabaseHealthResult> {
  const startedAt = Date.now();

  // Lightweight read-only connectivity check; does not expose credentials or records.
  await prisma.$queryRaw`SELECT 1 AS ok`;

  const tableCountRows = await prisma.$queryRaw<Array<{ count: bigint | number }>>`
    SELECT COUNT(*) AS count
    FROM sqlite_master
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
  `;

  const rawCount = tableCountRows[0]?.count ?? 0;
  const tablesDetected =
    typeof rawCount === 'bigint' ? Number(rawCount) : Number(rawCount);

  return {
    engine: 'sqlite',
    connected: true,
    latencyMs: Date.now() - startedAt,
    tablesDetected,
  };
}
