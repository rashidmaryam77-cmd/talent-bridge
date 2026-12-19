import type { NextFunction, Request, Response } from 'express';
import {
  getNotificationPreferencesForSeeker,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferencesForSeeker,
} from '../services/notifications.service.js';
import type { UpdateNotificationPreferencesInput } from '../validators/notifications.validator.js';

export const getNotifications = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const notifications = await listUserNotifications(
      req.user!.userId,
      req.user!.role
    );
    res.status(200).json({
      status: 'ok',
      notifications,
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const notification = await markNotificationRead(
      req.user!.userId,
      req.user!.role,
      String(req.params.id)
    );
    res.status(200).json({
      status: 'ok',
      notification,
    });
  } catch (error) {
    next(error);
  }
};

export const markAllAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const updatedCount = await markAllNotificationsRead(req.user!.userId);
    res.status(200).json({
      status: 'ok',
      updatedCount,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
};

export const getNotificationPreferences = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const preferences = await getNotificationPreferencesForSeeker(
      req.user!.userId
    );
    res.status(200).json({
      status: 'ok',
      preferences,
    });
  } catch (error) {
    next(error);
  }
};

export const updateNotificationPreferences = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const preferences = await updateNotificationPreferencesForSeeker(
      req.user!.userId,
      req.body as UpdateNotificationPreferencesInput
    );
    res.status(200).json({
      status: 'ok',
      message: 'Notification preferences saved.',
      preferences,
    });
  } catch (error) {
    next(error);
  }
};
