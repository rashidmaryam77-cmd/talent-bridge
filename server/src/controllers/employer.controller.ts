import type { NextFunction, Request, Response } from 'express';
import { buildSafeUser } from '../services/auth.service.js';
import {
  createEmployerVacancy,
  extractVacancyRequirementsFromText,
  getEmployerApplicationDetails,
  getEmployerOrganization,
  getEmployerOverview,
  getEmployerSettings,
  scheduleEmployerInterview,
  updateEmployerApplicationStatus,
  updateEmployerOrganization,
  updateEmployerSettings,
  updateEmployerVacancy,
  updateEmployerVacancyStatus,
} from '../services/employer.service.js';
import type {
  CreateVacancyInput,
  ExtractVacancyInput,
  ScheduleInterviewInput,
  UpdateApplicationStatusInput,
  UpdateEmployerSettingsInput,
  UpdateOrganizationInput,
  UpdateVacancyInput,
  UpdateVacancyStatusInput,
} from '../validators/employer.validator.js';

export const getOverview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await getEmployerOverview(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      ...overview,
    });
  } catch (error) {
    next(error);
  }
};

export const getOrganization = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organization = await getEmployerOrganization(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      organization,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrganization = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const organization = await updateEmployerOrganization(
      userId,
      req.body as UpdateOrganizationInput
    );
    const user = await buildSafeUser(userId);

    res.status(200).json({
      status: 'ok',
      message: 'Organization profile updated successfully.',
      organization,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const getSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const settings = await getEmployerSettings(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      ...settings,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const settings = await updateEmployerSettings(
      userId,
      req.body as UpdateEmployerSettingsInput
    );
    const user = await buildSafeUser(userId);
    res.status(200).json({
      status: 'ok',
      message: 'Employer settings saved successfully.',
      ...settings,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const extractVacancyRequirements = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await extractVacancyRequirementsFromText(
      req.user!.userId,
      req.body as ExtractVacancyInput
    );
    res.status(200).json({
      status: 'ok',
      requirements: result.requirements,
      extractedFields: result.extractedFields,
      usedOcr: result.usedOcr ?? false,
    });
  } catch (error) {
    next(error);
  }
};

export const createVacancy = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as CreateVacancyInput;
    const vacancy = await createEmployerVacancy(req.user!.userId, body);
    res.status(201).json({
      status: 'ok',
      message:
        body.mode === 'publish'
          ? 'Vacancy published successfully.'
          : 'Vacancy saved as draft.',
      vacancy,
    });
  } catch (error) {
    next(error);
  }
};

export const updateVacancy = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as UpdateVacancyInput;
    const vacancy = await updateEmployerVacancy(
      req.user!.userId,
      String(req.params.id),
      body
    );
    res.status(200).json({
      status: 'ok',
      message:
        body.mode === 'publish'
          ? 'Vacancy updated and published.'
          : 'Vacancy updated and saved as draft.',
      vacancy,
    });
  } catch (error) {
    next(error);
  }
};

export const getApplicationDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const details = await getEmployerApplicationDetails(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json({
      status: 'ok',
      ...details,
    });
  } catch (error) {
    next(error);
  }
};

export const updateVacancyStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as UpdateVacancyStatusInput;
    const vacancy = await updateEmployerVacancyStatus(
      req.user!.userId,
      String(req.params.id),
      body.status
    );
    res.status(200).json({
      status: 'ok',
      message: `Vacancy status updated to ${vacancy.status}.`,
      vacancy,
    });
  } catch (error) {
    next(error);
  }
};

export const updateApplicationStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as UpdateApplicationStatusInput;
    const application = await updateEmployerApplicationStatus(
      req.user!.userId,
      String(req.params.id),
      body.status
    );
    res.status(200).json({
      status: 'ok',
      message: `Applicant status updated to ${application.status}.`,
      application,
    });
  } catch (error) {
    next(error);
  }
};

export const scheduleInterview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const interview = await scheduleEmployerInterview(
      req.user!.userId,
      String(req.params.id),
      req.body as ScheduleInterviewInput
    );
    res.status(201).json({
      status: 'ok',
      message: `Round ${interview.roundNumber} interview scheduled successfully.`,
      interview,
    });
  } catch (error) {
    next(error);
  }
};
