import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';

const normalizeSong = (song) => song ? { ...song, _id: song.id } : null;
const normalizeSongs = (songs) => Array.isArray(songs) ? songs.map(normalizeSong) : songs;

const emitMusicUpdate = (req, action, data) => {
  const io = req.app.get('io');
  if (io && req.user && req.user.relationshipId) {
    io.to(req.user.relationshipId.toString()).emit('music_state_change', {
      action,
      data: normalizeSong(data) || data,
      senderName: req.user.name || 'Partner'
    });
  }
};

export const getSharedSongs = async (req, res) => {
  try {
    const songs = await prisma.sharedSong.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { createdAt: 'desc' },
      include: {
        uploader: {
          select: { id: true, name: true, avatar: true }
        }
      }
    });
    sendSuccess(res, 'Shared songs fetched successfully', { songs: normalizeSongs(songs) });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const uploadSharedSong = async (req, res) => {
  try {
    const { title, artist, duration } = req.body;
    let audioUrl = '';

    if (req.file) {
      audioUrl = req.file.path;
    } else {
      return sendError(res, 'No audio file uploaded', 400);
    }

    const song = await prisma.sharedSong.create({
      data: {
        relationshipId: req.user.relationshipId,
        uploaderId: req.user.id,
        title: title || 'Uploaded Audio',
        artist: artist || 'Unknown Artist',
        duration: duration ? parseFloat(duration) : 180,
        source: 'downloaded',
        audioUrl
      },
      include: {
        uploader: {
          select: { id: true, name: true, avatar: true }
        }
      }
    });

    const normalized = normalizeSong(song);
    emitMusicUpdate(req, 'song_added', normalized);
    sendSuccess(res, 'Song uploaded successfully', { song: normalized }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const addSharedSong = async (req, res) => {
  try {
    const { title, artist, albumCover, duration, source, spotifyUrl, audioUrl } = req.body;

    const song = await prisma.sharedSong.create({
      data: {
        relationshipId: req.user.relationshipId,
        uploaderId: req.user.id,
        title: title || 'Shared Song',
        artist: artist || 'Unknown Artist',
        albumCover: albumCover || null,
        duration: duration ? parseFloat(duration) : 180,
        source: source || 'spotify',
        spotifyUrl: spotifyUrl || null,
        audioUrl: audioUrl || null
      },
      include: {
        uploader: {
          select: { id: true, name: true, avatar: true }
        }
      }
    });

    const normalized = normalizeSong(song);
    emitMusicUpdate(req, 'song_added', normalized);
    sendSuccess(res, 'Song added successfully', { song: normalized }, 201);
  } catch (error) {
    sendError(res, error.message, 500);
  }
};

export const deleteSharedSong = async (req, res) => {
  try {
    const { id } = req.params;
    const song = await prisma.sharedSong.findFirst({
      where: { id, relationshipId: req.user.relationshipId }
    });

    if (!song) return sendError(res, 'Song not found', 404);

    await prisma.sharedSong.delete({ where: { id } });

    emitMusicUpdate(req, 'song_deleted', { id, _id: id });
    sendSuccess(res, 'Song deleted successfully', { id });
  } catch (error) {
    sendError(res, error.message, 500);
  }
};
