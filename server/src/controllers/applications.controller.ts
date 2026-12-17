import type { NextFunction, Request, Response } from 'express';
import {
  listSeekerApplications,
  submitSeekerApplication,
  withdrawSeekerApplication,
} from '../services/applications.service.js';
import type { CreateApplicationInput } from '../validators/applications.validator.js';

export const getMyApplications = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const applications = await listSeekerApplications(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      applications,
    });
  } catch (error) {
    next(error);
  }
};

export const createApplication = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as CreateApplicationInput;
    const result = await submitSeekerApplication(req.user!.userId, body.vacancyId);

    res.status(result.alreadyApplied ? 200 : 201).json({
      status: 'ok',
      message: result.alreadyApplied
        ? 'You have already applied for this vacancy.'
        : 'Application submitted successfully.',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export const withdrawApplication = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const application = await withdrawSeekerApplication(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json({
      status: 'ok',
      message: 'Application withdrawn successfully.',
      application,
    });
  } catch (error) {
    next(error);
  }
};
