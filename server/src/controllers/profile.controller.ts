import type { NextFunction, Request, Response } from 'express';
import { buildSafeUser } from '../services/auth.service.js';
import {
  clearJobSeekerProfileData,
  getJobSeekerProfile,
  updateJobSeekerDiscoverability,
  updateJobSeekerProfile,
} from '../services/profile.service.js';
import type { UpdateProfileInput } from '../validators/profile.validator.js';

export const getProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const result = await getJobSeekerProfile(userId);

    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const result = await updateJobSeekerProfile(
      userId,
      req.body as UpdateProfileInput
    );
    const user = await buildSafeUser(userId);

    res.status(200).json({
      status: 'ok',
      message: 'Profile changes saved successfully.',
      ...result,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateDiscoverability = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { isDiscoverable } = req.body as { isDiscoverable: boolean };
    const savedValue = await updateJobSeekerDiscoverability(
      userId,
      isDiscoverable
    );

    res.status(200).json({
      status: 'ok',
      isDiscoverable: savedValue,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const result = await clearJobSeekerProfileData(userId);
    const user = await buildSafeUser(userId);

    res.status(200).json({
      status: 'ok',
      message: 'Profile data cleared successfully.',
      ...result,
      user,
    });
  } catch (error) {
    next(error);
  }
};
