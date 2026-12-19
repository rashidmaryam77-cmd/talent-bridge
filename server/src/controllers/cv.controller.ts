import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { buildSafeUser } from '../services/auth.service.js';
import {
  confirmCvProfileForUser,
  deleteCvForUser,
  getCvFileForUser,
  getSavedCvForUser,
  uploadAndExtractCvForUser,
} from '../services/cv.service.js';
import type { ConfirmCvInput, UploadCvInput } from '../validators/cv.validator.js';

export const getCv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const cvSummary = await getSavedCvForUser(userId);

    res.status(200).json({
      status: 'ok',
      cvSummary,
      geminiAvailable: Boolean(env.GEMINI_API_KEY && env.GEMINI_ALLOW_CV_TEXT),
    });
  } catch (error) {
    next(error);
  }
};

export const uploadCv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const result = await uploadAndExtractCvForUser(
      userId,
      req.body as UploadCvInput
    );

    res.status(200).json({
      status: 'ok',
      message: 'CV uploaded and extracted successfully.',
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export const confirmCv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const result = await confirmCvProfileForUser(
      userId,
      req.body as ConfirmCvInput
    );
    const user = await buildSafeUser(userId);

    res.status(200).json({
      status: 'ok',
      message: 'CV data confirmed and saved to your profile.',
      ...result,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadCv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const file = await getCvFileForUser(req.user!.userId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replace(/"/g, '_')}"`
    );
    res.status(200).send(file.buffer);
  } catch (error) {
    next(error);
  }
};

export const deleteCv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await deleteCvForUser(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      message: 'Uploaded CV deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
