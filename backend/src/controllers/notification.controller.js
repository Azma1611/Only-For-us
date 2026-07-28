import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';

/**
 * GET /api/notifications
 */
export const getNotifications = async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });
    return sendSuccess(res, 'Notifications fetched successfully.', { notifications });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/:id/read
 */
export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    let notification = await prisma.notification.findUnique({
      where: { id }
    });

    if (!notification) {
      return sendError(res, 'Notification not found.', 404);
    }

    if (notification.userId !== req.user.id) {
      return sendError(res, 'You are not authorized to update this notification.', 403);
    }

    notification = await prisma.notification.update({
      where: { id },
      data: { read: true }
    });

    return sendSuccess(res, 'Notification marked as read.', { notification });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/read-all
 */
export const markAllAsRead = async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, read: false },
      data: { read: true }
    });
    return sendSuccess(res, 'All notifications marked as read.');
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/notifications/:id
 */
export const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const notification = await prisma.notification.findUnique({
      where: { id }
    });

    if (!notification) {
      return sendError(res, 'Notification not found.', 404);
    }

    if (notification.userId !== req.user.id) {
      return sendError(res, 'You are not authorized to delete this notification.', 403);
    }

    await prisma.notification.delete({
      where: { id }
    });
    return sendSuccess(res, 'Notification deleted successfully.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/notifications
 */
export const createNotification = async (req, res, next) => {
  try {
    const { title, message, type } = req.body;
    if (!title || !message) {
      return sendError(res, 'Title and message fields are required.', 400);
    }

    const notification = await prisma.notification.create({
      data: {
        userId: req.user.id,
        relationshipId: req.user.relationshipId,
        title,
        message,
        type: type || 'general',
        read: false,
      }
    });

    return sendSuccess(res, 'Notification created successfully.', { notification }, 201);
  } catch (error) {
    next(error);
  }
};
