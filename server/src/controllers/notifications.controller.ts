import type { NextFunction, Request, Response } from 'express';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.service.js';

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
