# Team Management Backend API

A RESTful API built with Node.js, Express, and PostgreSQL for managing direct sales teams, invitations, and task assignments.

## Features

- 🔐 JWT-based authentication
- 👥 Team member management
- 📨 Invitation system with unique codes
- ✅ Task/goal assignment and tracking
- 📊 Team hierarchy and statistics
- 🧪 Comprehensive test coverage

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Language**: TypeScript (strict mode)
- **Testing**: Jest + Supertest
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Setup Instructions

### 1. Clone the repository

```bash
git clone <repository-url>
cd team-management-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up PostgreSQL database

Create a new PostgreSQL database:

```sql
CREATE DATABASE team_management;
```

### 4. Configure environment variables

Copy `.env.example` to `.env` and update the values:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_NAME=team_management
DB_USER=postgres
DB_PASSWORD=your_password

JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d
```

### 5. Run database migrations

```bash
npm run migrate
```

Or manually run the SQL schema:

```bash
psql -U postgres -d team_management -f src/database/schema.sql
```

### 6. Start the development server

```bash
npm run dev
```

The server will start on `http://localhost:3000` (or your configured PORT).

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get current user profile (requires auth)

### Invitations

- `POST /api/invitations` - Create a new invitation (requires auth)
- `GET /api/invitations` - Get all invitations (requires auth)
- `POST /api/invitations/accept` - Accept an invitation (requires auth)

### Team Management

- `GET /api/team/members` - Get team members with pagination (requires auth)
- `GET /api/team/hierarchy` - Get team hierarchy (requires auth)
- `GET /api/team/stats` - Get team statistics (requires auth)

### Tasks

- `POST /api/tasks` - Create a new task (requires auth)
- `GET /api/tasks` - Get tasks assigned by the leader (requires auth)
- `GET /api/tasks/my-tasks` - Get tasks assigned to current user (requires auth)
- `PATCH /api/tasks/:taskId/status` - Update task status (requires auth)

## Testing

Run all tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run tests with coverage:

```bash
npm test -- --coverage
```

### Testing Strategy

The test suite includes:

1. **Authentication Tests** (`src/__tests__/auth.test.ts`)
   - User registration with validation
   - Login with credentials
   - Profile retrieval with JWT
   - Error handling for invalid inputs

2. **Invitation Tests** (`src/__tests__/invitations.test.ts`)
   - Creating invitations
   - Retrieving invitations with filters
   - Accepting invitations
   - Team relationship creation

3. **Task Tests** (`src/__tests__/tasks.test.ts`)
   - Task creation and assignment
   - Task filtering by status and assignee
   - Task status updates
   - Permission checks

All tests use a test database and include proper setup/teardown.

## Project Structure

```
src/
├── __tests__/          # Test files
├── config/             # Configuration (database)
├── controllers/        # Request handlers
├── database/           # Database schema
├── middleware/         # Custom middleware (auth)
├── routes/             # API routes
├── types/              # TypeScript types
├── utils/              # Helper functions
└── index.ts            # Application entry point
```

## API Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Error Handling

The API returns consistent error responses:

```json
{
  "error": "Error message description"
}
```

HTTP status codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `500` - Internal Server Error

## Database Schema

### Users Table
- Stores user information (email, password, name, role)
- Roles: 'leader' or 'member'

### Team Relationships Table
- Tracks who invited whom
- Creates the team hierarchy

### Invitations Table
- Stores pending/accepted/declined invitations
- Unique invitation codes for sharing

### Tasks Table
- Task assignments with status tracking
- Due dates and completion tracking

## Development

Build the project:

```bash
npm run build
```

Start production server:

```bash
npm start
```

## Scalability Considerations

1. **Pagination**: Team members and tasks use pagination to handle large datasets
2. **Database Indexing**: Indexes on frequently queried columns
3. **Connection Pooling**: PostgreSQL connection pool for efficient database access
4. **Recursive Queries**: Optimized team hierarchy queries with depth limits
5. **Caching Strategy**: Ready for Redis integration for session management

## Security Best Practices

- Passwords hashed with bcryptjs
- JWT tokens with expiration
- Input validation on all endpoints
- SQL injection prevention with parameterized queries
- CORS configured for cross-origin requests

## License

MIT

