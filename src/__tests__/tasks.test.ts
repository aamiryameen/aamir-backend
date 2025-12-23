import request from 'supertest';
import app from '../index';
import pool from '../config/database';

describe('Tasks API', () => {
  let leaderToken: string;
  let memberToken: string;
  let leaderId: number;
  let memberId: number;
  let taskId: number;

  beforeAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM users WHERE email LIKE $1', ['task-test%@example.com']);

    // Create a leader user
    const leaderRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'task-test-leader@example.com',
        password: 'password123',
        firstName: 'Leader',
        lastName: 'Task',
        role: 'leader',
      });
    leaderToken = leaderRes.body.token;
    leaderId = leaderRes.body.user.id;

    // Create a member user
    const memberRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'task-test-member@example.com',
        password: 'password123',
        firstName: 'Member',
        lastName: 'Task',
        role: 'member',
      });
    memberToken = memberRes.body.token;
    memberId = memberRes.body.user.id;

    // Create team relationship
    await pool.query(
      'INSERT INTO team_relationships (leader_id, member_id) VALUES ($1, $2)',
      [leaderId, memberId]
    );
  });

  afterAll(async () => {
    // Clean up after tests
    await pool.query('DELETE FROM users WHERE email LIKE $1', ['task-test%@example.com']);
  });

  describe('POST /api/tasks', () => {
    it('should create a task successfully', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          title: 'Complete sales report',
          description: 'Prepare and submit Q4 sales report',
          assignedTo: memberId,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe('Complete sales report');
      expect(response.body.assignedBy).toBe(leaderId);
      expect(response.body.assignedTo).toBe(memberId);
      expect(response.body.status).toBe('pending');

      taskId = response.body.id; // Save for later tests
    });

    it('should fail without authentication', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .send({
          title: 'Test task',
          assignedTo: memberId,
        });

      expect(response.status).toBe(401);
    });

    it('should fail with missing required fields', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          title: 'Test task',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('required');
    });

    it('should fail when assigning to non-team member', async () => {
      // Create another user not in the team
      const otherUser = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'task-test-other@example.com',
          password: 'password123',
          firstName: 'Other',
          lastName: 'User',
          role: 'member',
        });

      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${leaderToken}`)
        .send({
          title: 'Test task',
          assignedTo: otherUser.body.user.id,
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain('team members');
    });
  });

  describe('GET /api/tasks', () => {
    it('should get all tasks assigned by the leader', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${leaderToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('assignedBy');
      expect(response.body[0]).toHaveProperty('assignedTo');
    });

    it('should filter tasks by status', async () => {
      const response = await request(app)
        .get('/api/tasks?status=pending')
        .set('Authorization', `Bearer ${leaderToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach((task: any) => {
        expect(task.status).toBe('pending');
      });
    });

    it('should filter tasks by assigned member', async () => {
      const response = await request(app)
        .get(`/api/tasks?assignedTo=${memberId}`)
        .set('Authorization', `Bearer ${leaderToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach((task: any) => {
        expect(task.assignedTo.id).toBe(memberId);
      });
    });
  });

  describe('GET /api/tasks/my-tasks', () => {
    it('should get tasks assigned to the current user', async () => {
      const response = await request(app)
        .get('/api/tasks/my-tasks')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('should fail without authentication', async () => {
      const response = await request(app).get('/api/tasks/my-tasks');

      expect(response.status).toBe(401);
    });
  });

  describe('PATCH /api/tasks/:taskId/status', () => {
    it('should update task status successfully', async () => {
      const response = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          status: 'in_progress',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('in_progress');
    });

    it('should mark task as completed', async () => {
      const response = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          status: 'completed',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('completed');
      expect(response.body.completedAt).toBeTruthy();
    });

    it('should fail with invalid status', async () => {
      const response = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          status: 'invalid_status',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid status');
    });

    it('should fail for non-existent task', async () => {
      const response = await request(app)
        .patch('/api/tasks/99999/status')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          status: 'completed',
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });
});

