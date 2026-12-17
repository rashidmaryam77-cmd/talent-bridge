import type { SafeUserResponse } from './auth.js';

declare global {
  namespace Express {
    interface Request {
      user?: SafeUserResponse;
    }
  }
}

export {};
