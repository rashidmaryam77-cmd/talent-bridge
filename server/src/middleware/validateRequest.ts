import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject } from 'zod';
import { ZodError } from 'zod';

export const validateRequest =
  (schema: AnyZodObject, { useParsedValues = false } = {}) =>
  (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      if (useParsedValues) {
        if ('body' in parsed) req.body = parsed.body;
        if ('params' in parsed) req.params = parsed.params;
        if ('query' in parsed) res.locals.validatedQuery = parsed.query;
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          status: 'error',
          message: 'Request validation failed.',
          errors: error.errors.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
