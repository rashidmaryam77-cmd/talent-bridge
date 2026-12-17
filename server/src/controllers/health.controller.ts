import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { checkDatabaseConnection } from '../services/health.service.js';

export const getHealthStatus = (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    service: 'TalentBridge AI Backend API',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
};

export const getDatabaseHealthStatus = async (
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> => {
  try {
    const dbHealth = await checkDatabaseConnection();
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: dbHealth,
    });
  } catch {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      database: {
        engine: 'sqlite',
        connected: false,
      },
      message: 'Unable to connect to the SQLite database.',
    });
  }
};
