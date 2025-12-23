import { Response } from 'express';
import pool from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { generateInvitationCode, generateShareLink, validatePhoneNumber } from '../utils/helpers';

export const createInvitation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { contactName, contactPhone } = req.body;

    // Validation
    if (!contactName || !contactPhone) {
      res.status(400).json({ error: 'Contact name and phone required' });
      return;
    }

    if (!validatePhoneNumber(contactPhone)) {
      res.status(400).json({ error: 'Invalid phone number format' });
      return;
    }

    // Generate unique invitation code
    const invitationCode = generateInvitationCode();

    // Create invitation
    const result = await pool.query(
      `INSERT INTO invitations (leader_id, contact_name, contact_phone, invitation_code)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.id, contactName, contactPhone, invitationCode]
    );

    const invitation = result.rows[0];
    const shareLink = generateShareLink(invitationCode);

    res.status(201).json({
      id: invitation.id,
      contactName: invitation.contact_name,
      contactPhone: invitation.contact_phone,
      status: invitation.status,
      invitationCode: invitation.invitation_code,
      shareLink,
      createdAt: invitation.created_at,
    });
  } catch (error) {
    console.error('Create invitation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getInvitations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { status } = req.query;
    let query = 'SELECT * FROM invitations WHERE leader_id = $1';
    const params: any[] = [req.user.id];

    if (status && ['pending', 'accepted', 'declined'].includes(status as string)) {
      query += ' AND status = $2';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);

    const invitations = result.rows.map(inv => ({
      id: inv.id,
      contactName: inv.contact_name,
      contactPhone: inv.contact_phone,
      status: inv.status,
      invitationCode: inv.invitation_code,
      shareLink: generateShareLink(inv.invitation_code),
      createdAt: inv.created_at,
      updatedAt: inv.updated_at,
    }));

    res.json(invitations);
  } catch (error) {
    console.error('Get invitations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const acceptInvitation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { invitationCode } = req.body;

    if (!invitationCode) {
      res.status(400).json({ error: 'Invitation code required' });
      return;
    }

    // Find invitation
    const invResult = await pool.query(
      'SELECT * FROM invitations WHERE invitation_code = $1',
      [invitationCode]
    );

    if (invResult.rows.length === 0) {
      res.status(404).json({ error: 'Invitation not found' });
      return;
    }

    const invitation = invResult.rows[0];

    // Check if user is trying to accept their own invitation
    if (invitation.leader_id === req.user.id) {
      res.status(400).json({ error: 'You cannot accept your own invitation' });
      return;
    }

    if (invitation.status !== 'pending') {
      res.status(400).json({ error: 'Invitation already processed' });
      return;
    }

    // Check if relationship already exists
    const existingRelationship = await pool.query(
      'SELECT * FROM team_relationships WHERE leader_id = $1 AND member_id = $2',
      [invitation.leader_id, req.user.id]
    );

    if (existingRelationship.rows.length > 0) {
      res.status(400).json({ error: 'You are already a member of this team' });
      return;
    }

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Update invitation status
      await client.query(
        'UPDATE invitations SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['accepted', invitation.id]
      );

      // Create team relationship
      await client.query(
        'INSERT INTO team_relationships (leader_id, member_id) VALUES ($1, $2)',
        [invitation.leader_id, req.user.id]
      );

      await client.query('COMMIT');

      res.json({ message: 'Invitation accepted successfully' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Accept invitation error:', error);
    
    // Handle duplicate key constraint violation
    if (error.code === '23505') {
      res.status(400).json({ error: 'You are already a member of this team' });
      return;
    }
    
    res.status(500).json({ error: 'Internal server error' });
  }
};

