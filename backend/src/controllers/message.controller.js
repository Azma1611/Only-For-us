import prisma from '../database/connection.js';
import { uploadToCloudinary } from '../services/cloudinary.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { emitToCouple } from '../socket/socket.js';
import logger from '../utils/logger.js';

/**
 * GET /api/messages
 */
export const getMessages = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    if (!relationshipId) {
      return sendError(res, 'You must be in a relationship to fetch message history.', 400);
    }

    // Sort by chronological order
    const messages = await prisma.message.findMany({
      where: { relationshipId },
      orderBy: { createdAt: 'asc' }
    });
    return sendSuccess(res, 'Messages fetched successfully.', { messages });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/messages
 */
export const sendMessage = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    if (!relationshipId) {
      return sendError(res, 'You must be in a relationship to send messages.', 400);
    }

    const rel = await prisma.relationship.findUnique({ where: { id: relationshipId } });
    if (!rel) {
      return sendError(res, 'Relationship space not found.', 404);
    }

    // Determine partner recipient
    const receiverId = rel.partnerOneId === req.user.id
      ? rel.partnerTwoId
      : rel.partnerOneId;

    if (!receiverId) {
      return sendError(res, 'Your partner has not joined the relationship space yet.', 400);
    }

    const { message, messageType } = req.body;
    let attachmentUrl = null;

    if (req.file) {
      // Upload media directly to Cloudinary attachments folder
      attachmentUrl = await uploadToCloudinary(req.file.buffer, 'chat_attachments');
    }

    const newMessage = await prisma.message.create({
      data: {
        relationshipId,
        senderId: req.user.id,
        receiverId: receiverId,
        text: message || '',
        type: messageType || (req.file ? 'image' : 'text'),
        mediaUrl: attachmentUrl,
        deliveredTo: [req.user.id],
      }
    });

    logger.info(`Message ID ${newMessage.id} sent from user ${req.user.name} inside relationship ${relationshipId}`);

    // Broadcast message payload to couple socket room
    emitToCouple(relationshipId, 'chat_message', { message: newMessage });

    return sendSuccess(res, 'Message sent successfully.', { message: newMessage }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/messages/:id/seen
 */
export const markAsSeen = async (req, res, next) => {
  try {
    const { id } = req.params;
    const message = await prisma.message.findUnique({ where: { id } });

    if (!message) {
      return sendError(res, 'Message not found.', 404);
    }

    if (message.receiverId !== req.user.id) {
      return sendError(res, 'You are not authorized to mark this message as read.', 403);
    }

    let readBy = Array.isArray(message.readBy) ? message.readBy : (message.readBy ? JSON.parse(message.readBy) : []);
    if (!readBy.includes(req.user.id)) {
      readBy.push(req.user.id);
      await prisma.message.update({
        where: { id },
        data: { readBy }
      });
    }

    // Notify partner socket of read receipt
    emitToCouple(message.relationshipId, 'message_seen', {
      messageId: message.id,
      userId: req.user.id,
    });

    return sendSuccess(res, 'Message marked as seen.', { message });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/messages/:id
 */
export const deleteMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const message = await prisma.message.findUnique({ where: { id } });

    if (!message) {
      return sendError(res, 'Message not found.', 404);
    }

    if (message.senderId !== req.user.id) {
      return sendError(res, 'You are not authorized to delete this message.', 403);
    }

    await prisma.message.delete({ where: { id } });
    
    // Broadcast delete event
    emitToCouple(message.relationshipId, 'message_deleted', { messageId: id });

    return sendSuccess(res, 'Message deleted successfully.');
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/messages/:id
 */
export const updateMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!message) {
      return sendError(res, 'Message text is required to update.', 400);
    }

    const msg = await prisma.message.findUnique({ where: { id } });

    if (!msg) {
      return sendError(res, 'Message not found.', 404);
    }

    if (msg.senderId !== req.user.id) {
      return sendError(res, 'You are not authorized to update this message.', 403);
    }

    const updatedMsg = await prisma.message.update({
      where: { id },
      data: { text: message }
    });

    // Broadcast edit event to couple room
    emitToCouple(updatedMsg.relationshipId, 'message_updated', { message: updatedMsg });

    return sendSuccess(res, 'Message updated successfully.', { message: updatedMsg });
  } catch (error) {
    next(error);
  }
};

