import { Response } from 'express';
import pool from '../config/database';
import { AuthRequest } from '../middleware/auth';

export const getTeamMembers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { page = '1', limit = '20' } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    // Get team members with pagination
    const result = await pool.query(
      `SELECT 
        u.id,
        u.email,
        u.first_name,
        u.last_name,
        u.phone_number,
        u.role,
        tr.invited_at,
        u.created_at
       FROM team_relationships tr
       JOIN users u ON tr.member_id = u.id
       WHERE tr.leader_id = $1
       ORDER BY tr.invited_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limitNum, offset]
    );

    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM team_relationships WHERE leader_id = $1',
      [req.user.id]
    );

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limitNum);

    const members = result.rows.map(member => ({
      id: member.id,
      email: member.email,
      firstName: member.first_name,
      lastName: member.last_name,
      phoneNumber: member.phone_number,
      role: member.role,
      joinedAt: member.invited_at,
      createdAt: member.created_at,
    }));

    res.json({
      members,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalCount,
        hasMore: pageNum < totalPages,
      },
    });
  } catch (error) {
    console.error('Get team members error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTeamHierarchy = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    // Get the user's team hierarchy (simplified version)
    const result = await pool.query(
      `WITH RECURSIVE team_tree AS (
        -- Base case: direct reports
        SELECT 
          tr.leader_id,
          tr.member_id,
          u.first_name,
          u.last_name,
          u.email,
          1 as level
        FROM team_relationships tr
        JOIN users u ON tr.member_id = u.id
        WHERE tr.leader_id = $1
        
        UNION ALL
        
        -- Recursive case: reports of reports (limited to 3 levels)
        SELECT 
          tr.leader_id,
          tr.member_id,
          u.first_name,
          u.last_name,
          u.email,
          tt.level + 1
        FROM team_relationships tr
        JOIN users u ON tr.member_id = u.id
        JOIN team_tree tt ON tr.leader_id = tt.member_id
        WHERE tt.level < 3
      )
      SELECT * FROM team_tree ORDER BY level, first_name`,
      [req.user.id]
    );

    const hierarchy = result.rows.map(row => ({
      leaderId: row.leader_id,
      memberId: row.member_id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      level: row.level,
    }));

    res.json(hierarchy);
  } catch (error) {
    console.error('Get team hierarchy error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTeamStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    // Get various team statistics
    const [memberCount, pendingInvites, completedTasks] = await Promise.all([
      pool.query(
        'SELECT COUNT(*) FROM team_relationships WHERE leader_id = $1',
        [req.user.id]
      ),
      pool.query(
        'SELECT COUNT(*) FROM invitations WHERE leader_id = $1 AND status = $2',
        [req.user.id, 'pending']
      ),
      pool.query(
        'SELECT COUNT(*) FROM tasks WHERE assigned_by = $1 AND status = $2',
        [req.user.id, 'completed']
      ),
    ]);

    res.json({
      totalMembers: parseInt(memberCount.rows[0].count),
      pendingInvitations: parseInt(pendingInvites.rows[0].count),
      completedTasks: parseInt(completedTasks.rows[0].count),
    });
  } catch (error) {
    console.error('Get team stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

