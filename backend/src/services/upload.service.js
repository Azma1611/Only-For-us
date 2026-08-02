import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, '../../uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'mock-cloud',
  api_key: process.env.CLOUDINARY_API_KEY || 'mock-key',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'mock-secret',
});

class CloudinaryStorage {
  constructor(opts) {
    this.cloudinary = opts.cloudinary;
  }
  _handleFile(req, file, cb) {
    const isCloudinaryConfigured = !!process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_KEY !== 'mock-key';
    if (!isCloudinaryConfigured) {
      let folderName = 'memories';
      if (file.mimetype.startsWith('audio/')) folderName = 'music';
      const targetDir = path.join(UPLOADS_DIR, folderName);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const ext = path.extname(file.originalname) || '';
      const filename = `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;
      const filePath = path.join(targetDir, filename);
      const writeStream = fs.createWriteStream(filePath);

      file.stream.pipe(writeStream);
      writeStream.on('finish', () => {
        const fileUrl = `/uploads/${folderName}/${filename}`;
        cb(null, { path: fileUrl, size: 0 });
      });
      writeStream.on('error', (err) => {
        cb(err);
      });
      return;
    }
    
    let resource_type = 'auto';
    if (file.mimetype.startsWith('video/') || file.mimetype.startsWith('audio/')) {
      resource_type = 'video';
    }
    
    const uploadStream = this.cloudinary.uploader.upload_stream(
      { folder: 'onlyforus/memories', resource_type: resource_type },
      (error, result) => {
        if (error) return cb(error);
        cb(null, { path: result.secure_url, size: result.bytes });
      }
    );
    file.stream.pipe(uploadStream);
  }
  _removeFile(req, file, cb) {
    delete file.path;
    cb(null);
  }
}

const storage = new CloudinaryStorage({ cloudinary });

export const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});
