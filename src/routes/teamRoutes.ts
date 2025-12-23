import { Router } from 'express';
import { getTeamMembers, getTeamHierarchy, getTeamStats } from '../controllers/teamController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/members', authenticate, getTeamMembers);
router.get('/hierarchy', authenticate, getTeamHierarchy);
router.get('/stats', authenticate, getTeamStats);

export default router;

