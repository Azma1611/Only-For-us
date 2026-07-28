import prisma from '../database/connection.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { emitToCouple } from '../socket/socket.js';
import logger from '../utils/logger.js';

/**
 * GET /api/chat/messages
 * Retrieves paginated messages history for a couple's relationship.
 */
export const getChatMessages = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    const { limit = 20, page = 1, search } = req.query;

    const where = {
      relationshipId,
      NOT: {
        deletedFor: {
          some: {
            id: req.user.id
          }
        }
      }
    };

    if (search) {
      where.text = { contains: search };
    }

    const totalMessages = await prisma.message.count({ where });
    const totalPages = Math.ceil(totalMessages / limit);

    const messages = await prisma.message.findMany({
      where,
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
        replyTo: {
          include: {
            sender: { select: { id: true, name: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit)
    });

    // Reverse messages to return chronological order (oldest first) to frontend
    const chronologicalMessages = messages.reverse();

    return sendSuccess(res, 'Messages retrieved successfully.', {
      messages: chronologicalMessages,
      pagination: {
        totalMessages,
        totalPages,
        currentPage: Number(page),
        limit: Number(limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/chat/message
 * Saves a new message and broadcasts it.
 */
export const createChatMessage = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    const { type, text, mediaUrl, fileName, mimeType, replyTo } = req.body;
    const receiverId = req.user.partnerId;

    const messageData = {
      relationshipId,
      senderId: req.user.id,
      receiverId,
      type: type || 'text',
      text: text || '',
      mediaUrl: mediaUrl || null,
      fileName: fileName || null,
      mimeType: mimeType || null,
      deliveredTo: { connect: [{ id: req.user.id }] },
      readBy: { connect: [{ id: req.user.id }] }
    };
    
    if (replyTo) {
      messageData.replyToId = replyTo;
    }

    const newMessage = await prisma.message.create({
      data: messageData
    });

    const populatedMessage = await prisma.message.findUnique({
      where: { id: newMessage.id },
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
        replyTo: {
          include: {
            sender: { select: { id: true, name: true } }
          }
        }
      }
    });

    // Emit live to room
    emitToCouple(relationshipId, 'receiveMessage', populatedMessage);

    return sendSuccess(res, 'Message created successfully.', { message: populatedMessage }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/chat/message/:id
 * Handles "delete for me" or "delete for everyone".
 */
export const deleteChatMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { type = 'me' } = req.query; // 'me' or 'everyone'
    let message = await prisma.message.findUnique({ where: { id } });

    if (!message) {
      return sendError(res, 'Message not found.', 404);
    }

    if (message.relationshipId !== req.user.relationshipId) {
      return sendError(res, 'Unauthorized action.', 403);
    }

    if (type === 'everyone') {
      if (message.senderId !== req.user.id) {
        return sendError(res, 'You can only delete your own messages for everyone.', 403);
      }

      const oldMediaUrl = message.mediaUrl;
      const mimeType = message.mimeType;

      // Wipe contents for safety
      message = await prisma.message.update({
        where: { id },
        data: {
          isDeleted: true,
          text: 'This message was deleted.',
          mediaUrl: null,
          fileName: null,
          mimeType: null
        }
      });

      // Clean up asset from Cloudinary
      if (oldMediaUrl) {
        let resourceType = 'image';
        if (mimeType) {
          if (mimeType.startsWith('video')) resourceType = 'video';
          else if (mimeType.startsWith('audio')) resourceType = 'video';
          else if (!mimeType.startsWith('image')) resourceType = 'raw';
        }
        deleteFromCloudinary(oldMediaUrl, resourceType).catch((err) => {
          logger.error(`Failed to delete asset during message deletion: ${err.message}`);
        });
      }

      // Notify couple room
      emitToCouple(message.relationshipId, 'deleteMessage', { messageId: id, type: 'everyone', message });
    } else {
      // delete for me
      message = await prisma.message.update({
        where: { id },
        data: {
          deletedFor: {
            connect: { id: req.user.id }
          }
        }
      });
    }

    return sendSuccess(res, 'Message deleted successfully.', { messageId: id, type });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/chat/message/:id
 * Edits message content.
 */
export const editChatMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!text) {
      return sendError(res, 'Message text is required.', 400);
    }

    let message = await prisma.message.findUnique({ where: { id } });
    if (!message) {
      return sendError(res, 'Message not found.', 404);
    }

    if (message.senderId !== req.user.id) {
      return sendError(res, 'You can only edit your own messages.', 403);
    }

    const populatedMessage = await prisma.message.update({
      where: { id },
      data: {
        text,
        isEdited: true
      },
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
        replyTo: {
          include: {
            sender: { select: { id: true, name: true } }
          }
        }
      }
    });

    // Notify couple room
    emitToCouple(message.relationshipId, 'editMessage', populatedMessage);

    return sendSuccess(res, 'Message updated successfully.', { message: populatedMessage });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/chat/upload
 * Handles media or general file uploading to Cloudinary.
 */
export const uploadChatFile = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 'No file provided for upload.', 400);
    }

    const folder = 'chat_attachments';
    const fileUrl = await uploadToCloudinary(req.file.buffer, folder);

    return sendSuccess(res, 'File uploaded successfully.', {
      mediaUrl: fileUrl,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
    });
  } catch (error) {
    next(error);
  }
};
