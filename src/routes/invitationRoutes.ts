import { Router } from 'express';
import { createInvitation, getInvitations, acceptInvitation } from '../controllers/invitationController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/', authenticate, createInvitation);
router.get('/', authenticate, getInvitations);
router.post('/accept', authenticate, acceptInvitation);

export default router;

