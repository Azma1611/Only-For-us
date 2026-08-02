import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';

const normalizeItem = (item) => item ? { ...item, _id: item.id } : null;
const normalizeItems = (items) => Array.isArray(items) ? items.map(normalizeItem) : items;

// Helper for socket events
const emitMemoryUpdate = (req, type, action, data) => {
  const io = req.app.get('io');
  if (io && req.user && req.user.relationshipId) {
    const payload = action === 'deleted' ? { _id: data._id || data.id, id: data._id || data.id } : normalizeItem(data);
    io.to(req.user.relationshipId.toString()).emit('memory_update', { type, action, data: payload });
  }
};

/* ==========================================================
 * MEMORIES
 * ========================================================== */

export const getMemories = async (req, res) => {
  try {
    const { type, albumId, favorite, sort = '-date' } = req.query;
    let where = { relationshipId: req.user.relationshipId };

    if (type) where.mediaType = type;
    if (albumId) where.albumId = albumId;
    if (favorite === 'true') where.favorite = true;

    const memoriesRaw = await prisma.memory.findMany({
      where,
      include: { createdBy: { select: { id: true, name: true, avatar: true } } },
      orderBy: { date: sort.startsWith('-') ? 'desc' : 'asc' }
    });
    
    const now = new Date();
    const memories = memoriesRaw.map(mem => {
      const isLocked = mem.unlockDate && mem.unlockDate > now;
      if (isLocked) {
        return {
          ...mem,
          title: 'Locked Time Capsule',
          description: 'This memory is locked until its unlock date.',
          mediaUrl: '',
          thumbnail: '',
          isLocked: true
        };
      }
      return {
        ...mem,
        _id: mem.id,
        isLocked: false
      };
    });

    sendSuccess(res, 'Success', { memories: normalizeItems(memories) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const createMemory = async (req, res) => {
  try {
    const { albumId, title, description, mediaType, location, date, tags, favorite, visibility, weather, mood, unlockDate } = req.body;
    
    const memoryData = { 
      createdById: req.user.id, 
      relationshipId: req.user.relationshipId,
      albumId: albumId || null,
      title,
      description: description || '',
      mediaType: mediaType || 'photo',
      location: location || '',
      date: date ? new Date(date) : undefined,
      tags: tags || [],
      favorite: favorite || false,
      visibility: visibility || 'shared',
      weather: weather || '',
      mood: mood || '',
      unlockDate: unlockDate ? new Date(unlockDate) : null
    };
    
    // If a file was uploaded via multer, use its Cloudinary path (or fallback mock)
    if (req.file) {
      if (req.file.path) {
        memoryData.mediaUrl = req.file.path;
      } else {
        // Mock fallback if cloudinary keys aren't set
        memoryData.mediaUrl = `https://placehold.co/600x400/EEE/31343C?text=Mock+${memoryData.mediaType || 'Media'}`;
      }
    }

    const memory = await prisma.memory.create({
      data: memoryData,
      include: { createdBy: { select: { id: true, name: true, avatar: true } } }
    });
    
    emitMemoryUpdate(req, 'memory', 'created', memory);
    sendSuccess(res, 'Memory created successfully', { memory: normalizeItem(memory) }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const updateMemory = async (req, res) => {
  try {
    const { id } = req.params;
    let memory = await prisma.memory.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });
    if (!memory) return sendError(res, 'Memory not found', 404);

    const { albumId, title, description, mediaType, location, date, tags, favorite, visibility, weather, mood, unlockDate } = req.body;

    memory = await prisma.memory.update({
      where: { id },
      data: {
        albumId,
        title,
        description,
        mediaType,
        location,
        date: date ? new Date(date) : undefined,
        tags,
        favorite,
        visibility,
        weather,
        mood,
        unlockDate: unlockDate !== undefined ? (unlockDate ? new Date(unlockDate) : null) : undefined
      },
      include: { createdBy: { select: { id: true, name: true, avatar: true } } }
    });

    emitMemoryUpdate(req, 'memory', 'updated', memory);
    sendSuccess(res, 'Success', { memory: normalizeItem(memory) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const deleteMemory = async (req, res) => {
  try {
    const { id } = req.params;
    const memory = await prisma.memory.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });
    if (!memory) return sendError(res, 'Memory not found', 404);

    await prisma.memory.delete({ where: { id } });

    emitMemoryUpdate(req, 'memory', 'deleted', { _id: id });
    sendSuccess(res, 'Memory deleted successfully', null);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

/* ==========================================================
 * ALBUMS
 * ========================================================== */

export const getAlbums = async (req, res) => {
  try {
    const albums = await prisma.album.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { createdAt: 'desc' }
    });
    sendSuccess(res, 'Success', { albums: normalizeItems(albums) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const createAlbum = async (req, res) => {
  try {
    const { title, coverImage, visibility } = req.body;
    const album = await prisma.album.create({
      data: {
        relationshipId: req.user.relationshipId,
        createdById: req.user.id,
        title,
        coverImage: coverImage || '',
        visibility: visibility || 'shared'
      }
    });
    emitMemoryUpdate(req, 'album', 'created', album);
    sendSuccess(res, 'Album created successfully', { album: normalizeItem(album) }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const deleteAlbum = async (req, res) => {
  try {
    const { id } = req.params;
    const album = await prisma.album.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });
    if (!album) return sendError(res, 'Album not found', 404);

    // Remove references to this album from memories
    // Handled automatically via Prisma (onDelete: SetNull on albumId in memory) if supported, or manually:
    await prisma.memory.updateMany({
      where: { albumId: id },
      data: { albumId: null }
    });
    
    await prisma.album.delete({ where: { id } });

    emitMemoryUpdate(req, 'album', 'deleted', { _id: id });
    sendSuccess(res, 'Album deleted successfully', null);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

/* ==========================================================
 * LOVE LETTERS
 * ========================================================== */

export const getLoveLetters = async (req, res) => {
  try {
    const letters = await prisma.loveLetter.findMany({
      where: {
        relationshipId: req.user.relationshipId,
        OR: [
          { visibility: 'shared' },
          { visibility: 'private', authorId: req.user.id }
        ]
      },
      include: { author: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'desc' }
    });
    sendSuccess(res, 'Success', { letters: normalizeItems(letters) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const createLoveLetter = async (req, res) => {
  try {
    const { title, content, theme, isDraft, scheduledFor, visibility } = req.body;
    const letter = await prisma.loveLetter.create({
      data: {
        relationshipId: req.user.relationshipId,
        authorId: req.user.id,
        title,
        content,
        theme: theme || 'classic',
        isDraft: isDraft || false,
        scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
        visibility: visibility || 'shared'
      },
      include: { author: { select: { id: true, name: true, avatar: true } } }
    });
    emitMemoryUpdate(req, 'loveletter', 'created', letter);
    sendSuccess(res, 'Love letter saved', { letter: normalizeItem(letter) }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const updateLoveLetter = async (req, res) => {
  try {
    const { id } = req.params;
    let letter = await prisma.loveLetter.findFirst({
      where: { id, relationshipId: req.user.relationshipId, authorId: req.user.id }
    });
    if (!letter) return sendError(res, 'Letter not found or unauthorized', 404);

    const { title, content, theme, isDraft, scheduledFor, visibility } = req.body;

    letter = await prisma.loveLetter.update({
      where: { id },
      data: {
        title,
        content,
        theme,
        isDraft,
        scheduledFor: scheduledFor !== undefined ? (scheduledFor ? new Date(scheduledFor) : null) : undefined,
        visibility
      },
      include: { author: { select: { id: true, name: true, avatar: true } } }
    });

    emitMemoryUpdate(req, 'loveletter', 'updated', letter);
    sendSuccess(res, 'Success', { letter: normalizeItem(letter) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const deleteLoveLetter = async (req, res) => {
  try {
    const { id } = req.params;
    const letter = await prisma.loveLetter.findFirst({
      where: { id, relationshipId: req.user.relationshipId, authorId: req.user.id }
    });
    if (!letter) return sendError(res, 'Letter not found or unauthorized', 404);

    await prisma.loveLetter.delete({ where: { id } });

    emitMemoryUpdate(req, 'loveletter', 'deleted', { _id: id });
    sendSuccess(res, 'Letter deleted successfully', null);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

/* ==========================================================
 * MILESTONES
 * ========================================================== */

export const getMilestones = async (req, res) => {
  try {
    const milestones = await prisma.milestone.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { date: 'desc' }
    });
    sendSuccess(res, 'Success', { milestones: normalizeItems(milestones) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const createMilestone = async (req, res) => {
  try {
    const { title, date, type } = req.body;
    const milestone = await prisma.milestone.create({
      data: {
        relationshipId: req.user.relationshipId,
        createdById: req.user.id,
        title,
        date: new Date(date),
        type: type || 'custom'
      }
    });
    emitMemoryUpdate(req, 'milestone', 'created', milestone);
    sendSuccess(res, 'Milestone added', { milestone: normalizeItem(milestone) }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const deleteMilestone = async (req, res) => {
  try {
    const { id } = req.params;
    const milestone = await prisma.milestone.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });
    if (!milestone) return sendError(res, 'Milestone not found', 404);

    await prisma.milestone.delete({ where: { id } });

    emitMemoryUpdate(req, 'milestone', 'deleted', { _id: id });
    sendSuccess(res, 'Milestone deleted successfully', null);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};
