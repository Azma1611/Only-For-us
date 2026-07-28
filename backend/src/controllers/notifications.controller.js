import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';

export const getNotifications = async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return sendSuccess(res, notifications);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await prisma.notification.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });

    if (!notification) return sendError(res, 'Notification not found', 404);

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true }
    });
    return sendSuccess(res, updated);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

export const markAllAsRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { relationshipId: req.user.relationshipId, isRead: false },
      data: { isRead: true }
    });
    return sendSuccess(res, { message: 'All notifications marked as read' });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.notification.deleteMany({
      where: { id, relationshipId: req.user.relationshipId }
    });
    return sendSuccess(res, { message: 'Deleted successfully' });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

export const subscribeToPush = async (req, res) => {
  try {
    // PushSubscription model not yet migrated to Prisma.
    // TODO: Add PushSubscription to schema.prisma
    return sendSuccess(res, { message: 'Subscribed to push notifications (mock)' });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};
