import request from 'supertest';
import app from '../index';
import pool from '../config/database';

describe('Invitations API', () => {
  let leaderToken: string;
  let memberToken: string;
  let leaderId: number;
  let memberId: number;

  beforeAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM users WHERE email LIKE $1', ['invite-test%@example.com']);

    // Create a leader user
    const leaderRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'invite-test-leader@example.com',
        password: 'password123',
        firstName: 'Leader',
        lastName: 'Test',
        role: 'leader',
      });
    leaderToken = leaderRes.body.token;
    leaderId = leaderRes.body.user.id;

    // Create a member user
    const memberRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'invite-test-member@example.com',
        password: 'password123',
        firstName: 'Member',
        lastName: 'Test',
        role: 'member',
      });
    memberToken = memberRes.body.token;
    memberId = memberRes.body.user.id;
  });

  afterAll(async () => {
    // Clean up after tests
    await pool.query('DELETE FROM users WHERE email LIKE $1', ['invite-test%@example.com']);
  });

  describe('POST /api/invitations', () => {
    it('should create an invitation successfully', async () => {
      const response = await request(app)
        .post('/api/invitations')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          contactName: 'John Doe',
          contactPhone: '+1234567890',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('invitationCode');
      expect(response.body).toHaveProperty('shareLink');
      expect(response.body.contactName).toBe('John Doe');
      expect(response.body.status).toBe('pending');
    });

    it('should fail without authentication', async () => {
      const response = await request(app)
        .post('/api/invitations')
        .send({
          contactName: 'Jane Doe',
          contactPhone: '+1234567890',
        });

      expect(response.status).toBe(401);
    });

    it('should fail with missing required fields', async () => {
      const response = await request(app)
        .post('/api/invitations')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          contactName: 'Jane Doe',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('phone required');
    });

    it('should fail with invalid phone number', async () => {
      const response = await request(app)
        .post('/api/invitations')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          contactName: 'Jane Doe',
          contactPhone: 'invalid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid phone');
    });
  });

  describe('GET /api/invitations', () => {
    it('should get all invitations for the leader', async () => {
      const response = await request(app)
        .get('/api/invitations')
        .set('Authorization', `Bearer ${leaderToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('should filter invitations by status', async () => {
      const response = await request(app)
        .get('/api/invitations?status=pending')
        .set('Authorization', `Bearer ${leaderToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach((inv: any) => {
        expect(inv.status).toBe('pending');
      });
    });

    it('should fail without authentication', async () => {
      const response = await request(app).get('/api/invitations');

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/invitations/accept', () => {
    let invitationCode: string;

    beforeAll(async () => {
      // Create an invitation
      const response = await request(app)
        .post('/api/invitations')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          contactName: 'Accept Test',
          contactPhone: '+9876543210',
        });
      invitationCode = response.body.invitationCode;
    });

    it('should accept an invitation successfully', async () => {
      const response = await request(app)
        .post('/api/invitations/accept')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          invitationCode,
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('accepted');
    });

    it('should fail with already processed invitation', async () => {
      const response = await request(app)
        .post('/api/invitations/accept')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          invitationCode, // Already accepted
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('already processed');
    });

    it('should fail with invalid invitation code', async () => {
      const response = await request(app)
        .post('/api/invitations/accept')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          invitationCode: 'invalid-code',
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });
});

