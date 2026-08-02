import express from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import { upload } from '../services/upload.service.js';
import {
  getSharedSongs,
  uploadSharedSong,
  addSharedSong,
  deleteSharedSong
} from '../controllers/music.controller.js';

const router = express.Router();

router.use(protect);

router.get('/', getSharedSongs);
router.post('/upload', upload.single('file'), uploadSharedSong);
router.post('/song', addSharedSong);
router.delete('/:id', deleteSharedSong);

export default router;
