import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import { projectSchema, projectUpdateSchema, calculationSchema, idParamSchema, paginationSchema } from '../validators/index.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
    }
  },
});

const router = Router();

router.use(authenticate);

router.post('/', validate(projectSchema), projectController.createProject);
router.get('/', validate(paginationSchema), projectController.getProjects);
router.get('/shared/:token', projectController.getSharedProject);
router.get('/:id', validate(idParamSchema), projectController.getProject);
router.put('/:id', validate(projectUpdateSchema), projectController.updateProject);
router.delete('/:id', validate(idParamSchema), projectController.deleteProject);

router.post('/:id/images', validate(idParamSchema), upload.array('images', 10), projectController.uploadImages);
router.post('/:id/process', validate(idParamSchema), projectController.processImage);
router.post('/:id/calculate-area', validate(idParamSchema), projectController.calculateArea);
router.post('/:id/calculate-volume', validate(idParamSchema), projectController.calculateVolume);
router.get('/:id/results/:resultId/steps', validate(idParamSchema), projectController.getCalculationSteps);
router.post('/:id/share', validate(idParamSchema), projectController.shareProject);

export default router;