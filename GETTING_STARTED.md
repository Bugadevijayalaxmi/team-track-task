# Getting Started - Quick Reference

## 🚀 Start the API (Docker - Recommended)

```bash
# Install Docker & Docker Compose first, then:
docker compose up -d

# API ready at: http://localhost:3000
# Docs at: http://localhost:3000/api-docs
```

The API automatically initializes the database schema on first startup.

## 🧪 Test the API

### Using Postman
1. Import `postman_collection.json` into Postman
2. Replace `<paste_access_token_here>` with actual tokens from login response

### Using curl

```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123",
    "full_name": "Test User"
  }'

# Login (copy accessToken from response)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123"
  }'

# List tasks (replace TOKEN with actual token)
curl -X GET "http://localhost:3000/api/tasks?page=1&limit=10" \
  -H "Authorization: Bearer TOKEN"
```

## 📋 API Endpoints Cheat Sheet

| Method | Endpoint | Auth | Role | Purpose |
|--------|----------|------|------|---------|
| POST | `/api/auth/register` | No | - | Register new user |
| POST | `/api/auth/login` | No | - | Login user |
| POST | `/api/auth/refresh` | No | - | Refresh tokens |
| GET | `/api/users/me` | Yes | Any | Get current user |
| GET | `/api/users` | Yes | ADMIN | List all users |
| POST | `/api/users` | Yes | ADMIN | Create user |
| PATCH | `/api/users/:id/role` | Yes | ADMIN | Update user role |
| DELETE | `/api/users/:id` | Yes | ADMIN | Delete user |
| POST | `/api/tasks` | Yes | Any | Create task |
| GET | `/api/tasks` | Yes | Any | List tasks (paginated) |
| GET | `/api/tasks/:id` | Yes | Any | Get task details |
| PATCH | `/api/tasks/:id` | Yes | Any | Update task |
| DELETE | `/api/tasks/:id` | Yes | ADMIN/MANAGER | Delete task |

## 🔐 Authentication Flow

```
1. User registers: POST /api/auth/register
   ↓ Returns: { accessToken, refreshToken }

2. User makes API call with: Authorization: Bearer accessToken
   ↓ Server validates token

3. Token expires (15 min)
   ↓ Client uses: POST /api/auth/refresh with refreshToken
   ↓ Returns: { accessToken (new), refreshToken (new) }

4. Refresh token expires (7 days)
   ↓ User must login again
```

## 🔑 Role Permissions Quick Reference

| Action | ADMIN | MANAGER | MEMBER |
|--------|-------|---------|--------|
| View all tasks | ✅ | ✅ | ✅ |
| Create tasks | ✅ | ✅ | ❌ |
| Update own tasks | ✅ | ✅ | ✅ |
| Update all tasks | ✅ | ✅ | ❌ |
| Delete tasks | ✅ | ✅ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| Assign tasks | ✅ | ✅ | ❌ |

## 📊 Task Status Flow

```
TODO
  ├→ IN_PROGRESS
  └→ BLOCKED

IN_PROGRESS
  ├→ IN_REVIEW
  ├→ BLOCKED
  └→ TODO

IN_REVIEW
  ├→ DONE
  ├→ BLOCKED
  └→ IN_PROGRESS

DONE
  └→ (no transitions, terminal state)

BLOCKED
  ├→ TODO
  └→ IN_PROGRESS
```

## 🛠 Local Development

```bash
# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Ensure PostgreSQL & Redis running locally
# Then start dev server with auto-reload
npm run dev

# Run tests
npm test

# Run linter
npm run lint
```

## 📚 API Documentation

Visit `http://localhost:3000/api-docs` for interactive Swagger/OpenAPI documentation.

## 🐛 Troubleshooting

### "Connection refused" error
- Ensure `docker compose up -d` is running
- Check: `docker compose ps`

### "Invalid token" error
- Token might have expired (15 min lifetime)
- Use refresh endpoint to get new token
- Check JWT_SECRET in .env matches

### Database not initialized
- Logs should show "✅ Database schema initialized"
- If not, check PostgreSQL is healthy: `docker compose logs postgres`

### Cache not working
- Check Redis is running: `docker compose logs redis`
- Cache has 5-minute TTL, won't show immediately on updates

## 📦 Project Files

```
team-task-tracker/
├── src/                          # Application code
│   ├── index.js                 # Entry point
│   ├── config/                  # Configurations
│   │   ├── database.js
│   │   ├── redis.js
│   │   └── initDb.js
│   ├── middleware/              # Express middleware
│   │   ├── authenticate.js
│   │   ├── rbac.js
│   │   ├── validation.js
│   │   ├── errorHandler.js
│   │   └── logger.js
│   ├── controllers/             # Business logic
│   │   ├── authController.js
│   │   ├── taskController.js
│   │   └── userController.js
│   ├── routes/                  # API routes
│   │   ├── auth.js
│   │   ├── tasks.js
│   │   └── users.js
│   ├── utils/                   # Helper functions
│   │   ├── jwt.js
│   │   └── cache.js
│   └── __tests__/               # Tests
│       ├── integration.test.js
│       └── setup.js
├── Dockerfile                    # Container image
├── docker-compose.yml           # Multi-container setup
├── package.json                 # Dependencies
├── .env.example                 # Environment template
├── .env                         # Local config (do not commit)
├── .gitignore                   # Git ignore rules
├── .eslintrc.json              # Linting config
├── jest.config.js              # Test config
├── README.md                    # Full documentation
├── SCHEMA.md                    # Database design
├── GETTING_STARTED.md           # This file
└── postman_collection.json      # Postman tests
```

## 🎯 Next Steps

1. **Run locally**: `docker compose up -d`
2. **Test API**: Import Postman collection or use curl
3. **Read more**: Check README.md for detailed docs
4. **Explore code**: Start with src/controllers/ and src/routes/
5. **Deploy**: Follow deployment checklist in README.md

---

**Built with ❤️ for the SDE II assignment**
