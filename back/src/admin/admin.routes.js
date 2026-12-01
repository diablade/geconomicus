import express from 'express';
import AdminController from './admin.controller.js';
import { sanitize } from './admin.sanitize.js';
import { validate } from '../misc/validate.tool.js';

const router = express.Router();

router.post('/login', validate(sanitize.login), AdminController.login);
router.use(AdminController.requireAdmin);
router.post('/export', validate(sanitize.export), AdminController.export);
router.post('/import', express.text({ limit: '200mb' }), AdminController.import);
router.post('/clean', AdminController.clean);
router.post('/session/delete', validate(sanitize.deleteSession), AdminController.deleteSession);
router.put('/session/dev-mode', validate(sanitize.devMode), AdminController.setDevMode);

export default router;
