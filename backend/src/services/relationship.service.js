import prisma from '../database/connection.js';

/**
 * Validates the invite code, creates the active Relationship, binds users, and cleans up old codes
 */
export const joinRelationship = async (joinerId, inviteCodeStr) => {
  const codeNormalized = inviteCodeStr.trim().toUpperCase();

  // Find the invite
  const invite = await prisma.inviteCode.findUnique({ where: { code: codeNormalized } });
  if (!invite) {
    const error = new Error('Invalid invite code.');
    error.statusCode = 404;
    throw error;
  }

  if (invite.expiresAt < new Date()) {
    const error = new Error('Invite expired.');
    error.statusCode = 400;
    throw error;
  }

  const inviterId = invite.ownerId;
  if (inviterId === joinerId) {
    const error = new Error('You cannot join your own invite code.');
    error.statusCode = 400;
    throw error;
  }

  const joiner = await prisma.user.findUnique({ where: { id: joinerId } });
  const inviter = await prisma.user.findUnique({ where: { id: inviterId } });

  if (!joiner || !inviter) {
    const error = new Error('User accounts associated with this transaction could not be located.');
    error.statusCode = 404;
    throw error;
  }

  if (joiner.relationshipId || joiner.partnerId) {
    const error = new Error('You are already connected in a relationship.');
    error.statusCode = 400;
    throw error;
  }

  if (inviter.relationshipId) {
    const existingRel = await prisma.relationship.findUnique({ where: { id: inviter.relationshipId } });
    if (existingRel && existingRel.partnerTwoId) {
      const error = new Error('Partner is already connected in another relationship.');
      error.statusCode = 400;
      throw error;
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

  // Update both Users
  await prisma.user.update({
    where: { id: joiner.id },
    data: { relationshipId: relationship.id, partnerId: inviter.id }
  });

  await prisma.user.update({
    where: { id: inviter.id },
    data: { relationshipId: relationship.id, partnerId: joiner.id }
  });

  // Delete all old invites owned by either user
  await prisma.inviteCode.deleteMany({
    where: { ownerId: { in: [joiner.id, inviter.id] } }
  });

  return {
    relationship,
    partner: inviter,
  };
};

/**
 * Disconnects the active couple relationship and wipes associated invite logs
 */
export const disconnectRelationship = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  if (!user.relationshipId) {
    const error = new Error('You are not in an active relationship.');
    error.statusCode = 400;
    throw error;
  }

  const relationshipId = user.relationshipId;
  const partnerId = user.partnerId;

  // Update the users first
  await prisma.user.update({
    where: { id: user.id },
    data: { relationshipId: null, partnerId: null }
  });

  if (partnerId) {
    await prisma.user.update({
      where: { id: partnerId },
      data: { relationshipId: null, partnerId: null }
    });
  }

  // Delete the Relationship document
  await prisma.relationship.delete({ where: { id: relationshipId } });

  // Delete any InviteCodes owned by either user
  const idsToDelete = [user.id];
  if (partnerId) idsToDelete.push(partnerId);

  await prisma.inviteCode.deleteMany({
    where: { ownerId: { in: idsToDelete } }
  });

  return true;
};
