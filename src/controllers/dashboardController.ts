import { Response } from 'express';
import pool from '../config/database';
import { AuthRequest } from '../middleware/auth';

export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    // Get comprehensive dashboard statistics
    const [
      memberCountResult,
      pendingInvitesResult,
      taskStatsResult,
      activeMembersResult,
    ] = await Promise.all([
      // Total team members
      pool.query(
        'SELECT COUNT(*) FROM team_relationships WHERE leader_id = $1',
        [req.user.id]
      ),
      // Pending invitations
      pool.query(
        'SELECT COUNT(*) FROM invitations WHERE leader_id = $1 AND status = $2',
        [req.user.id, 'pending']
      ),
      // Task statistics (total, completed, pending, in_progress)
      pool.query(
        `SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'completed') as completed,
          COUNT(*) FILTER (WHERE status = 'pending') as pending,
          COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress
         FROM tasks 
         WHERE assigned_by = $1`,
        [req.user.id]
      ),
      // Active members (members with at least one completed task in last 30 days)
      pool.query(
        `SELECT COUNT(DISTINCT t.assigned_to) 
         FROM tasks t
         JOIN team_relationships tr ON t.assigned_to = tr.member_id
         WHERE tr.leader_id = $1 
         AND t.status = 'completed'
         AND t.completed_at >= NOW() - INTERVAL '30 days'`,
        [req.user.id]
      ),
    ]);

    const totalMembers = parseInt(memberCountResult.rows[0].count);
    const pendingInvitations = parseInt(pendingInvitesResult.rows[0].count);
    const taskStats = taskStatsResult.rows[0];
    const activeMembers = parseInt(activeMembersResult.rows[0].count);

    const totalTasks = parseInt(taskStats.total);
    const completedTasks = parseInt(taskStats.completed);
    const pendingTasks = parseInt(taskStats.pending);
    const inProgressTasks = parseInt(taskStats.in_progress);
    
    // Calculate completion rate
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    res.json({
      totalMembers,
      activeMembers,
      pendingInvitations,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      completionRate,
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getRecentActivity = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { limit = '20' } = req.query;
    const limitNum = parseInt(limit as string);

    // Get recent activities from multiple sources
    const activities: Array<{
      id: string;
      type: string;
      user: { firstName: string; lastName: string };
      data: any;
      createdAt: Date;
    }> = [];

    // Get recent task completions
    const taskCompletions = await pool.query(
      `SELECT 
        t.id,
        t.title,
        t.completed_at as created_at,
        u.first_name,
        u.last_name
       FROM tasks t
       JOIN users u ON t.assigned_to = u.id
       JOIN team_relationships tr ON u.id = tr.member_id
       WHERE tr.leader_id = $1 
       AND t.status = 'completed'
       AND t.completed_at IS NOT NULL
       ORDER BY t.completed_at DESC
       LIMIT $2`,
      [req.user.id, Math.ceil(limitNum / 2)]
    );

    taskCompletions.rows.forEach((row) => {
      activities.push({
        id: `task_completed_${row.id}`,
        type: 'task_completed',
        user: {
          firstName: row.first_name,
          lastName: row.last_name,
        },
        data: { taskTitle: row.title },
        createdAt: row.created_at,
      });
    });

    // Get recent team member additions
    const newMembers = await pool.query(
      `SELECT 
        tr.id,
        tr.invited_at as created_at,
        u.first_name,
        u.last_name
       FROM team_relationships tr
       JOIN users u ON tr.member_id = u.id
       WHERE tr.leader_id = $1
       ORDER BY tr.invited_at DESC
       LIMIT $2`,
      [req.user.id, Math.ceil(limitNum / 2)]
    );

    newMembers.rows.forEach((row) => {
      activities.push({
        id: `member_joined_${row.id}`,
        type: 'member_joined',
        user: {
          firstName: row.first_name,
          lastName: row.last_name,
        },
        data: {},
        createdAt: row.created_at,
      });
    });

    // Get recent task creations
    const taskCreations = await pool.query(
      `SELECT 
        t.id,
        t.title,
        t.created_at,
        u.first_name,
        u.last_name
       FROM tasks t
       JOIN users u ON t.assigned_to = u.id
       WHERE t.assigned_by = $1
       ORDER BY t.created_at DESC
       LIMIT $2`,
      [req.user.id, Math.ceil(limitNum / 2)]
    );

    taskCreations.rows.forEach((row) => {
      activities.push({
        id: `task_created_${row.id}`,
        type: 'task_created',
        user: {
          firstName: row.first_name,
          lastName: row.last_name,
        },
        data: { taskTitle: row.title },
        createdAt: row.created_at,
      });
    });

    // Get recent invitation acceptances
    const acceptedInvitations = await pool.query(
      `SELECT 
        i.id,
        i.updated_at as created_at,
        i.contact_name
       FROM invitations i
       WHERE i.leader_id = $1
       AND i.status = 'accepted'
       ORDER BY i.updated_at DESC
       LIMIT $2`,
      [req.user.id, Math.ceil(limitNum / 2)]
    );

    acceptedInvitations.rows.forEach((row) => {
      activities.push({
        id: `invitation_accepted_${row.id}`,
        type: 'invitation_accepted',
        user: {
          firstName: row.contact_name.split(' ')[0] || row.contact_name,
          lastName: row.contact_name.split(' ').slice(1).join(' ') || '',
        },
        data: {},
        createdAt: row.created_at,
      });
    });

    // Sort all activities by date and limit
    const sortedActivities = activities
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limitNum)
      .map((activity) => ({
        id: activity.id,
        type: activity.type,
        user: activity.user,
        data: activity.data,
        createdAt: activity.createdAt,
      }));

    res.json(sortedActivities);
  } catch (error) {
    console.error('Get recent activity error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

