import prisma from '../database/connection.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * GET /api/users/profile
 */
export const getProfile = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { relationship: true }
    });
    
    if (user) {
      delete user.password;
    }
    
    return sendSuccess(res, 'User profile fetched successfully.', { user });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/profile
 */
export const updateProfile = async (req, res, next) => {
  try {
    const allowedUpdates = ['name', 'username', 'bio', 'phone', 'theme', 'language', 'notificationSettings'];
    const updates = {};

    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    // Check for username uniqueness if modified
    if (updates.username) {
      const exists = await prisma.user.findFirst({
        where: {
          username: updates.username,
          id: { not: req.user.id }
        }
      });
      if (exists) {
        return sendError(res, 'This username is already taken.', 400);
      }
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: updates
    });

    logger.info(`Profile updated for user: ${user.name}`);

    delete user.password;
    return sendSuccess(res, 'Profile updated successfully.', { user });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/avatar
 */
export const updateAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 'No avatar file was uploaded.', 400);
    }

    // Upload stream to Cloudinary folder 'avatars'
    const imageUrl = await uploadToCloudinary(req.file.buffer, 'avatars');
    const oldAvatar = req.user.avatar;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatar: imageUrl }
    });

    // Asynchronously delete previous avatar to avoid blocking response
    if (oldAvatar) {
      deleteFromCloudinary(oldAvatar);
    }

    logger.info(`Avatar uploaded for user: ${user.name}`);

    delete user.password;
    return sendSuccess(res, 'Avatar updated successfully.', { user });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/users/account
 */
export const deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Handle relationship updates if user belongs to an active relationship
    if (req.user.relationshipId) {
      const rel = await prisma.relationship.findUnique({
        where: { id: req.user.relationshipId }
      });
      
      if (rel) {
        if (rel.partnerOneId === userId) {
          if (rel.partnerTwoId) {
            // Promote partnerTwo to partnerOne and set status to pending
            await prisma.relationship.update({
              where: { id: rel.id },
              data: {
                partnerOneId: rel.partnerTwoId,
                partnerTwoId: null,
                relationshipStatus: 'pending'
              }
            });
          } else {
            // Delete relationship if there was only one user remaining
            await prisma.relationship.delete({ where: { id: rel.id } });
          }
        } else if (rel.partnerTwoId === userId) {
          await prisma.relationship.update({
            where: { id: rel.id },
            data: {
              partnerTwoId: null,
              relationshipStatus: 'pending'
            }
          });
        }
      }
    }

    // Delete user profile and session logs
    // Due to onDelete: Cascade on the Session model, sessions should be deleted automatically when user is deleted,
    // but doing it explicitly ensures no orphans if schema differs.
    await prisma.session.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } });

    logger.info(`Account deleted: User ID ${userId}`);

    return sendSuccess(res, 'Account deleted successfully.');
  } catch (error) {
    next(error);
  }
};
