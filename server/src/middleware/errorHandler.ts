import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

export const notFoundHandler = (
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  res.status(404).json({
    status: 'error',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const isOperational = err instanceof AppError ? err.isOperational : false;

  if (!isOperational && env.NODE_ENV !== 'test') {
    console.error('Unhandled server error:', err);
  }

  res.status(statusCode).json({
    status: 'error',
    message:
      isOperational || env.NODE_ENV === 'development'
        ? err.message
        : 'An unexpected internal server error occurred.',
  });
};
