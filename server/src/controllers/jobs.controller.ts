import type { NextFunction, Request, Response } from 'express';
import {
  getJobByIdForSeeker,
  listJobsForSeeker,
  listRecommendedJobsForSeeker,
  listSavedJobIdsForSeeker,
  toggleSavedJobForSeeker,
} from '../services/jobs.service.js';

export const listJobs = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await listJobsForSeeker(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export const listRecommendedJobs = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await listRecommendedJobsForSeeker(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export const getJobDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const job = await getJobByIdForSeeker(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json({
      status: 'ok',
      job,
    });
  } catch (error) {
    next(error);
  }
};

export const getSavedJobs = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const savedJobIds = await listSavedJobIdsForSeeker(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      savedJobIds,
    });
  } catch (error) {
    next(error);
  }
};

export const toggleSaveJob = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await toggleSavedJobForSeeker(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json({
      status: 'ok',
      message: result.saved
        ? 'Vacancy saved to your bookmarks.'
        : 'Vacancy removed from your bookmarks.',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};
