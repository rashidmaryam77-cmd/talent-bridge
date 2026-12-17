import type { NextFunction, Request, Response } from 'express';
import {
  createAdminProfessionalField,
  createAdminUser,
  deactivateAdminOrganization,
  deactivateAdminProfessionalField,
  getAdminOverview,
  updateAdminOrganization,
  updateAdminProfessionalField,
  updateAdminUser,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../services/admin.service.js';
import type {
  CreateProfessionalFieldInput,
  UpdateAdminOrganizationInput,
  UpdateAdminUserInput,
  UpdateAdminUserRoleInput,
  UpdateAdminUserStatusInput,
  UpdateProfessionalFieldInput,
} from '../validators/admin.validator.js';
import type { AdminRegisterInput } from '../validators/auth.validator.js';
import type { AuditEventsQuery } from '../validators/admin.validator.js';
import { listAuditEvents } from '../services/audit.service.js';

export const getAuditEvents = async (
  _req: Request,
  res: Response<unknown, { validatedQuery: AuditEventsQuery }>,
  next: NextFunction
): Promise<void> => {
  try {
    const { limit, before, q } = res.locals.validatedQuery;
    res.json({ status: 'ok', ...(await listAuditEvents(limit, before, q)) });
  } catch (error) {
    next(error);
  }
};

export const getOverview = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await getAdminOverview();
    res.status(200).json({
      status: 'ok',
      ...overview,
    });
  } catch (error) {
    next(error);
  }
};

export const postUser = async (
  req: Request<Record<string, never>, unknown, AdminRegisterInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await createAdminUser(req.user!.userId, req.body);
    res.status(201).json({ status: 'ok', message: 'User created successfully.', user });
  } catch (error) {
    next(error);
  }
};

export const putUser = async (
  req: Request<{ id: string }, unknown, UpdateAdminUserInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await updateAdminUser(req.user!.userId, req.params.id, req.body);
    res.status(200).json({ status: 'ok', message: 'User updated successfully.', user });
  } catch (error) {
    next(error);
  }
};

export const patchUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await updateAdminUserStatus(
      req.user!.userId,
      String(req.params.id),
      req.body as UpdateAdminUserStatusInput
    );
    res.status(200).json({
      status: 'ok',
      message: `User status updated to ${user.status}.`,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const patchUserRole = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await updateAdminUserRole(
      req.user!.userId,
      String(req.params.id),
      req.body as UpdateAdminUserRoleInput
    );
    res.status(200).json({
      status: 'ok',
      message: `User role updated to ${user.role}.`,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const putOrganization = async (
  req: Request<{ id: string }, unknown, UpdateAdminOrganizationInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organization = await updateAdminOrganization(
      req.user!.userId,
      req.params.id,
      req.body
    );
    res.status(200).json({
      status: 'ok',
      message: 'Organization updated successfully.',
      organization,
    });
  } catch (error) {
    next(error);
  }
};

export const patchOrganizationStatus = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organization = await deactivateAdminOrganization(req.user!.userId, req.params.id);
    res.status(200).json({
      status: 'ok',
      message: 'Organization deactivated successfully.',
      organization,
    });
  } catch (error) {
    next(error);
  }
};

export const postProfessionalField = async (
  req: Request<Record<string, never>, unknown, CreateProfessionalFieldInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const field = await createAdminProfessionalField(
      req.user!.userId,
      req.body
    );
    res.status(201).json({
      status: 'ok',
      message: 'Professional field created successfully.',
      field,
    });
  } catch (error) {
    next(error);
  }
};

export const putProfessionalField = async (
  req: Request<{ id: string }, unknown, UpdateProfessionalFieldInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const field = await updateAdminProfessionalField(
      req.user!.userId,
      req.params.id,
      req.body
    );
    res.status(200).json({
      status: 'ok',
      message: 'Professional field updated successfully.',
      field,
    });
  } catch (error) {
    next(error);
  }
};

export const patchProfessionalFieldStatus = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const field = await deactivateAdminProfessionalField(
      req.user!.userId,
      req.params.id
    );
    res.status(200).json({
      status: 'ok',
      message: 'Professional field deactivated successfully.',
      field,
    });
  } catch (error) {
    next(error);
  }
};
