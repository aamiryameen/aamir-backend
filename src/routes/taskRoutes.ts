import { Router } from 'express';
import { createTask, getTasks, getMyTasks, updateTaskStatus } from '../controllers/taskController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/', authenticate, createTask);
router.get('/', authenticate, getTasks);
router.get('/my-tasks', authenticate, getMyTasks);
router.patch('/:taskId/status', authenticate, updateTaskStatus);

export default router;

