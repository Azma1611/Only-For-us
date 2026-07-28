import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { sendInvitationAcceptedEmail } from '../services/email.service.js';
import { emitToCouple } from '../socket/socket.js';
import logger from '../utils/logger.js';

/**
 * POST /api/relationship/create
 */
export const createRelationship = async (req, res, next) => {
  try {
    const user = req.user;

    if (user.relationshipId) {
      return sendError(res, 'You are already in an active relationship.', 400);
    }

    // Initialize relationship space as pending
    const relationship = await prisma.relationship.create({
      data: {
        sharedTheme: 'normal',
        partnerOneId: user.id,
      }
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { relationshipId: relationship.id }
    });

    logger.info(`Relationship space initiated: ID ${relationship.id} by user ${user.name}`);

    return sendSuccess(res, 'Relationship space initiated successfully. Awaiting partner join.', {
      relationship,
    }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/relationship/join
 */
export const joinRelationship = async (req, res, next) => {
  try {
    const { inviteCode } = req.body;
    const joiner = req.user;

    if (!inviteCode) {
      return sendError(res, 'Invitation code is required.', 400);
    }

    if (joiner.relationshipId) {
      return sendError(res, 'You are already in an active relationship.', 400);
    }

    // Find invite code in db
    const invite = await prisma.inviteCode.findUnique({
      where: { code: inviteCode.trim().toUpperCase() },
      include: { creator: true }
    });

    if (!invite) {
      return sendError(res, 'Invalid invitation code.', 400);
    }
    
    const inviter = invite.creator;

    if (inviter.id === joiner.id) {
      return sendError(res, 'You cannot join using your own invitation code.', 400);
    }

    if (inviter.relationshipId) {
      const existingRel = await prisma.relationship.findUnique({ where: { id: inviter.relationshipId } });
      if (existingRel && existingRel.partnerTwoId) {
        return sendError(res, 'The owner of this invitation code is already in a full relationship.', 400);
      }
    }

    let relationship;

    if (inviter.relationshipId) {
      relationship = await prisma.relationship.update({
        where: { id: inviter.relationshipId },
        data: { partnerTwoId: joiner.id }
      });
    } else {
      relationship = await prisma.relationship.create({
        data: {
          sharedTheme: 'normal',
          partnerOneId: inviter.id,
          partnerTwoId: joiner.id,
        }
      });
    }

    // Bind relationshipId to both user accounts
    await prisma.user.update({ where: { id: inviter.id }, data: { relationshipId: relationship.id, partnerId: joiner.id } });
    await prisma.user.update({ where: { id: joiner.id }, data: { relationshipId: relationship.id, partnerId: inviter.id } });

    logger.info(`Relationship linked: ID ${relationship.id} between ${inviter.name} and ${joiner.name}`);

    // Email inviter about successful connect
    await sendInvitationAcceptedEmail(inviter.email, inviter.name, joiner.name);

    // Broadcast live dashboard join event via Socket room
    emitToCouple(relationship.id, 'partner_joined', {
      relationship,
      partner: joiner,
    });

    return sendSuccess(res, 'Connected successfully! Your shared space is ready.', {
      relationship,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/relationship
 */
export const getRelationship = async (req, res, next) => {
  try {
    if (!req.user.relationshipId) {
      return sendSuccess(res, 'No active relationship space connected.', { relationship: null });
    }

    const relationship = await prisma.relationship.findUnique({
      where: { id: req.user.relationshipId },
      include: {
        partnerOne: { select: { id: true, name: true, email: true, username: true, avatar: true } },
        partnerTwo: { select: { id: true, name: true, email: true, username: true, avatar: true } },
      }
    });

    return sendSuccess(res, 'Relationship details fetched successfully.', { relationship });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/relationship
 */
export const updateRelationship = async (req, res, next) => {
  try {
    if (!req.user.relationshipId) {
      return sendError(res, 'You must be in a relationship to update shared settings.', 400);
    }

    const allowedUpdates = ['anniversary', 'theme'];
    const updates = {};

    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const relationship = await prisma.relationship.update({
      where: { id: req.user.relationshipId },
      data: updates
    });

    // Emit updated space specs to couples via sockets
    emitToCouple(req.user.relationshipId, 'relationship_updated', { relationship });

    logger.info(`Relationship settings updated: ID ${relationship.id}`);

    return sendSuccess(res, 'Relationship settings updated successfully.', { relationship });
  } catch (error) {
    next(error);
  }
};
