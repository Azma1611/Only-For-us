import { Server } from 'socket.io';
import { verifyAccessToken } from '../services/jwt.service.js';
import prisma from '../database/connection.js';
import logger from '../utils/logger.js';

let io = null;

/**
 * Initializes and binds Socket.io logic to the HTTP server.
 * Handles secure authorization handshakes and routes events inside private couple rooms.
 */
export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: ['http://localhost:5173', 'http://localhost:5174'],
      credentials: true,
    },
  });

  // Secure socket handshake authorization using JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.token;
      
      if (!token) {
        return next(new Error('Authentication failed, secure token missing.'));
      }

      const decoded = verifyAccessToken(token);
      const user = await prisma.user.findUnique({ where: { id: decoded.id } });

      if (!user) {
        return next(new Error('Authentication failed, user account not found.'));
      }

      socket.user = user;
      next();
    } catch (error) {
      logger.error('Socket authentication handshake failure:', error.message);
      return next(new Error('Authentication failed, token validation error.'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    logger.info(`Socket connected: User ${user.name} <${user.email}>`);

    // Toggle user status to online in database
    await prisma.user.update({
      where: { id: user.id },
      data: { onlineStatus: 'online' }
    });
    user.onlineStatus = 'online';

    const relationshipId = user.relationshipId;
    
    if (relationshipId) {
      socket.join(relationshipId);
      logger.info(`User ${user.name} automatically joined relationship room: ${relationshipId}`);

      // Broadcast userOnline presence to the couple room
      socket.to(relationshipId).emit('userOnline', {
        userId: user.id,
        onlineStatus: 'online',
      });
    }

    // Event: heartbeat
    socket.on('heartbeat', () => {
      socket.emit('heartbeat', { status: 'ack', timestamp: new Date() });
    });

    // Event: joinRelationshipRoom
    socket.on('joinRelationshipRoom', ({ relationshipId: rId }) => {
      if (!user.relationshipId || user.relationshipId !== rId) {
        logger.warn(`Unauthorized room join attempt by user ${user.id} to room ${rId}`);
        socket.emit('error', { message: 'Unauthorized room access.' });
        return;
      }
      socket.join(rId);
      logger.info(`User ${user.name} explicitly joined room ${rId}`);
      
      // Let the partner know we are online
      socket.to(rId).emit('userOnline', {
        userId: user.id,
        onlineStatus: 'online',
      });
    });

    // Event: leaveRelationshipRoom
    socket.on('leaveRelationshipRoom', ({ relationshipId: rId }) => {
      socket.leave(rId);
      logger.info(`User ${user.name} left room ${rId}`);
    });

    // Event: sendMessage
    socket.on('sendMessage', async (messageData) => {
      try {
        if (!user.relationshipId) {
          socket.emit('error', { message: 'Must be in an active relationship to chat.' });
          return;
        }

        const { type, text, mediaUrl, fileName, mimeType, replyTo } = messageData;
        const receiverId = user.partnerId;

        if (!receiverId) {
          socket.emit('error', { message: 'No partner connected in this relationship.' });
          return;
        }

        const newMessage = await prisma.message.create({
          data: {
            relationshipId: user.relationshipId,
            senderId: user.id,
            receiverId: receiverId,
            type: type || 'text',
            text: text || '',
            mediaUrl: mediaUrl || null,
            fileName: fileName || null,
            mimeType: mimeType || null,
            replyToId: replyTo || null,
            deliveredTo: [user.id],
            readBy: [user.id],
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

        // Broadcast to both partners in relationship room
        io.to(user.relationshipId).emit('receiveMessage', newMessage);
      } catch (error) {
        logger.error(`Error in sendMessage socket event: ${error.message}`);
        socket.emit('error', { message: 'Failed to send message via socket.' });
      }
    });

    // Event: typingStart
    socket.on('typingStart', () => {
      if (relationshipId) {
        socket.to(relationshipId).emit('typingStart', { userId: user.id });
      }
    });

    // Event: typingStop
    socket.on('typingStop', () => {
      if (relationshipId) {
        socket.to(relationshipId).emit('typingStop', { userId: user.id });
      }
    });

    // Event: messageDelivered
    socket.on('messageDelivered', async ({ messageId }) => {
      try {
        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        
        let deliveredTo = Array.isArray(msg?.deliveredTo) ? msg.deliveredTo : (msg?.deliveredTo ? JSON.parse(msg.deliveredTo) : []);
        if (msg && !deliveredTo.includes(user.id)) {
          deliveredTo.push(user.id);
          await prisma.message.update({
            where: { id: messageId },
            data: { deliveredTo }
          });
          if (relationshipId) {
            socket.to(relationshipId).emit('messageDelivered', { messageId, userId: user.id });
          }
        }
      } catch (error) {
        logger.error(`Error in messageDelivered: ${error.message}`);
      }
    });

    // Event: messageSeen
    socket.on('messageSeen', async ({ messageId }) => {
      try {
        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        
        let readBy = Array.isArray(msg?.readBy) ? msg.readBy : (msg?.readBy ? JSON.parse(msg.readBy) : []);
        let deliveredTo = Array.isArray(msg?.deliveredTo) ? msg.deliveredTo : (msg?.deliveredTo ? JSON.parse(msg.deliveredTo) : []);

        if (msg && !readBy.includes(user.id)) {
          readBy.push(user.id);
          if (!deliveredTo.includes(user.id)) {
            deliveredTo.push(user.id);
          }
          await prisma.message.update({
            where: { id: messageId },
            data: { readBy, deliveredTo }
          });
          if (relationshipId) {
            socket.to(relationshipId).emit('messageSeen', { messageId, userId: user.id });
          }
        }
      } catch (error) {
        logger.error(`Error in messageSeen: ${error.message}`);
      }
    });

    // Event: messageReaction
    socket.on('messageReaction', async ({ messageId, emoji }) => {
      try {
        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        if (!msg) return;

        let reactions = Array.isArray(msg.reactions) ? msg.reactions : (msg.reactions ? JSON.parse(msg.reactions) : []);

        const existingReactionIndex = reactions.findIndex(
          (r) => r.sender === user.id
        );

        if (existingReactionIndex > -1) {
          if (reactions[existingReactionIndex].emoji === emoji) {
            reactions.splice(existingReactionIndex, 1);
          } else {
            reactions[existingReactionIndex].emoji = emoji;
          }
        } else {
          reactions.push({ sender: user.id, emoji });
        }

        await prisma.message.update({
          where: { id: messageId },
          data: { reactions }
        });

        if (relationshipId) {
          io.to(relationshipId).emit('messageReaction', {
            messageId,
            reactions,
            userId: user.id
          });
        }
      } catch (error) {
        logger.error(`Error in messageReaction: ${error.message}`);
      }
    });

    // Event: deleteMessage
    socket.on('deleteMessage', async ({ messageId, type }) => {
      try {
        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        if (!msg) return;

        if (type === 'everyone') {
          if (msg.senderId !== user.id) {
            socket.emit('error', { message: 'Unauthorized deletion.' });
            return;
          }
          
          await prisma.message.update({
            where: { id: messageId },
            data: {
              isDeleted: true,
              text: 'This message was deleted.',
              mediaUrl: null,
              fileName: null,
              mimeType: null,
            }
          });

          if (relationshipId) {
            io.to(relationshipId).emit('deleteMessage', { messageId, type: 'everyone', message: await prisma.message.findUnique({ where: { id: messageId } }) });
          }
        } else {
          let deletedFor = Array.isArray(msg.deletedFor) ? msg.deletedFor : (msg.deletedFor ? JSON.parse(msg.deletedFor) : []);
          if (!deletedFor.includes(user.id)) {
            deletedFor.push(user.id);
            await prisma.message.update({
              where: { id: messageId },
              data: { deletedFor }
            });
          }
          socket.emit('deleteMessage', { messageId, type: 'me' });
        }
      } catch (error) {
        logger.error(`Error in deleteMessage socket event: ${error.message}`);
      }
    });

    // Event: editMessage
    socket.on('editMessage', async ({ messageId, text }) => {
      try {
        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        if (!msg) return;
        if (msg.senderId !== user.id) {
          socket.emit('error', { message: 'Unauthorized edit.' });
          return;
        }

        const populatedMsg = await prisma.message.update({
          where: { id: messageId },
          data: {
            text: text,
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

        if (relationshipId) {
          io.to(relationshipId).emit('editMessage', populatedMsg);
        }
      } catch (error) {
        logger.error(`Error in editMessage: ${error.message}`);
      }
    });

    // Event: mediaUpload
    socket.on('media_upload', (media) => {
      if (relationshipId) socket.to(relationshipId).emit('media_upload', media);
    });

    // Event: mediaDelete
    socket.on('media_delete', ({ mediaId, type }) => {
      if (relationshipId) socket.to(relationshipId).emit('media_delete', { mediaId, type });
    });

    // Event: mediaDownload
    socket.on('media_download', ({ mediaId, userId }) => {
      if (relationshipId) socket.to(relationshipId).emit('media_download', { mediaId, userId });
    });

    // Event: mediaFavorite
    socket.on('media_favorite', ({ mediaId, isFavorited, userId }) => {
      if (relationshipId) socket.to(relationshipId).emit('media_favorite', { mediaId, isFavorited, userId });
    });

    // Event: mediaSeen
    socket.on('media_seen', ({ mediaId, userId }) => {
      if (relationshipId) socket.to(relationshipId).emit('media_seen', { mediaId, userId });
    });

    // Event: themeChanged — mood theme synchronization
    socket.on('theme_changed', (data) => {
      if (relationshipId) {
        socket.to(relationshipId).emit('theme_changed', {
          theme: data.theme,
          updatedBy: {
            id: user.id,
            name: user.name,
            avatar: user.avatar,
          },
          updatedAt: new Date(),
        });
      }
    });

    // Event: music_play
    socket.on('music_play', (data) => {
      if (relationshipId) {
        socket.to(relationshipId).emit('music_play', {
          ...data,
          senderName: user.name || 'Partner',
          senderId: user.id
        });
      }
    });

    // Event: music_control (pause, play, seek, next, prev, repeat, shuffle, volume)
    socket.on('music_control', (data) => {
      if (relationshipId) {
        socket.to(relationshipId).emit('music_control', {
          ...data,
          senderName: user.name || 'Partner',
          senderId: user.id
        });
      }
    });

    // Event: music_sync
    socket.on('music_sync', (data) => {
      if (relationshipId) {
        socket.to(relationshipId).emit('music_sync', {
          ...data,
          senderName: user.name || 'Partner',
          senderId: user.id
        });
      }
    });

    // Event: Disconnection handling
    socket.on('disconnect', async () => {
      logger.info(`Socket disconnected: User ${user.name} <${user.email}>`);
      
      // Update presence flags and set lastSeen timestamp
      await prisma.user.update({
        where: { id: user.id },
        data: {
          onlineStatus: 'offline',
          lastSeen: new Date()
        }
      });

      if (relationshipId) {
        socket.to(relationshipId).emit('userOffline', {
          userId: user.id,
          onlineStatus: 'offline',
          lastSeen: new Date(),
        });
      }
    });
  });

  return io;
};

/**
 * Returns the active Socket.io server instance.
 */
export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized.');
  }
  return io;
};

/**
 * Emits an event to all users joined inside a private relationship room.
 */
export const emitToCouple = (relationshipId, event, data) => {
  if (io && relationshipId) {
    io.to(relationshipId).emit(event, data);
  }
};

/**
 * Emits an event directly to a single user socket.
 */
export const emitToUser = async (userId, event, data) => {
  if (!io) return;
  const sockets = await io.fetchSockets();
  for (const socket of sockets) {
    if (socket.user && socket.user.id === userId) {
      socket.emit(event, data);
    }
  }
};
