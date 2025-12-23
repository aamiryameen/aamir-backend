import { Response } from 'express';
import pool from '../config/database';
import { AuthRequest } from '../middleware/auth';

export const createTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { title, description, assignedTo, dueDate } = req.body;

    // Validation
    if (!title || !assignedTo) {
      res.status(400).json({ error: 'Title and assignedTo are required' });
      return;
    }

    // Check if assigned user is in the team
    const teamCheck = await pool.query(
      'SELECT id FROM team_relationships WHERE leader_id = $1 AND member_id = $2',
      [req.user.id, assignedTo]
    );

    if (teamCheck.rows.length === 0) {
      res.status(403).json({ error: 'Can only assign tasks to your team members' });
      return;
    }

    // Create task
    const result = await pool.query(
      `INSERT INTO tasks (title, description, assigned_by, assigned_to, due_date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [title, description || null, req.user.id, assignedTo, dueDate || null]
    );

    const task = result.rows[0];
    res.status(201).json({
      id: task.id,
      title: task.title,
      description: task.description,
      assignedBy: task.assigned_by,
      assignedTo: task.assigned_to,
      status: task.status,
      dueDate: task.due_date,
      createdAt: task.created_at,
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTasks = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { status, assignedTo, page = '1', limit = '20' } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    let query = `
      SELECT 
        t.*,
        u1.first_name as assigned_by_first_name,
        u1.last_name as assigned_by_last_name,
        u2.first_name as assigned_to_first_name,
        u2.last_name as assigned_to_last_name
      FROM tasks t
      JOIN users u1 ON t.assigned_by = u1.id
      JOIN users u2 ON t.assigned_to = u2.id
      WHERE t.assigned_by = $1
    `;
    const params: any[] = [req.user.id];
    let paramCount = 1;

    if (status && ['pending', 'in_progress', 'completed'].includes(status as string)) {
      paramCount++;
      query += ` AND t.status = $${paramCount}`;
      params.push(status);
    }

    if (assignedTo) {
      paramCount++;
      query += ` AND t.assigned_to = $${paramCount}`;
      params.push(assignedTo);
    }

    query += ` ORDER BY t.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(limitNum, offset);

    const result = await pool.query(query, params);

    const tasks = result.rows.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description,
      assignedBy: {
        id: task.assigned_by,
        firstName: task.assigned_by_first_name,
        lastName: task.assigned_by_last_name,
      },
      assignedTo: {
        id: task.assigned_to,
        firstName: task.assigned_to_first_name,
        lastName: task.assigned_to_last_name,
      },
      status: task.status,
      dueDate: task.due_date,
      completedAt: task.completed_at,
      createdAt: task.created_at,
    }));

    res.json(tasks);
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getMyTasks = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { status } = req.query;
    let query = `
      SELECT 
        t.*,
        u.first_name as assigned_by_first_name,
        u.last_name as assigned_by_last_name
      FROM tasks t
      JOIN users u ON t.assigned_by = u.id
      WHERE t.assigned_to = $1
    `;
    const params: any[] = [req.user.id];

    if (status && ['pending', 'in_progress', 'completed'].includes(status as string)) {
      query += ' AND t.status = $2';
      params.push(status);
    }

    query += ' ORDER BY t.created_at DESC';

    const result = await pool.query(query, params);

    const tasks = result.rows.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description,
      assignedBy: {
        id: task.assigned_by,
        firstName: task.assigned_by_first_name,
        lastName: task.assigned_by_last_name,
      },
      status: task.status,
      dueDate: task.due_date,
      completedAt: task.completed_at,
      createdAt: task.created_at,
    }));

    res.json(tasks);
  } catch (error) {
    console.error('Get my tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateTaskStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { taskId } = req.params;
    const { status } = req.body;

    if (!status || !['pending', 'in_progress', 'completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }

    // Check if user owns this task (either assigned by or assigned to)
    const taskCheck = await pool.query(
      'SELECT * FROM tasks WHERE id = $1 AND (assigned_by = $2 OR assigned_to = $2)',
      [taskId, req.user.id]
    );

    if (taskCheck.rows.length === 0) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    // Update task status
    const completedAt = status === 'completed' ? new Date() : null;
    const result = await pool.query(
      `UPDATE tasks 
       SET status = $1, completed_at = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, completedAt, taskId]
    );

    const task = result.rows[0];
    res.json({
      id: task.id,
      title: task.title,
      description: task.description,
      assignedBy: task.assigned_by,
      assignedTo: task.assigned_to,
      status: task.status,
      dueDate: task.due_date,
      completedAt: task.completed_at,
      updatedAt: task.updated_at,
    });
  } catch (error) {
    console.error('Update task status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

