const request = require('supertest');
const app = require('../index');

describe('Auth Endpoints', () => {
    let accessToken;
    let refreshToken;

    describe('POST /api/auth/register', () => {
        it('should register a new user successfully', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'test@example.com',
                    password: 'TestPassword123',
                    full_name: 'Test User',
                });

            expect(response.status).toBe(201);
            expect(response.body.code).toBe('USER_CREATED');
            expect(response.body.data.user.email).toBe('test@example.com');
            expect(response.body.data.accessToken).toBeDefined();
            expect(response.body.data.refreshToken).toBeDefined();

            accessToken = response.body.data.accessToken;
            refreshToken = response.body.data.refreshToken;
        });

        it('should not register with invalid email', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'invalid-email',
                    password: 'TestPassword123',
                    full_name: 'Test User',
                });

            expect(response.status).toBe(400);
            expect(response.body.code).toBe('VALIDATION_ERROR');
        });

        it('should not register with short password', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'test2@example.com',
                    password: 'short',
                    full_name: 'Test User',
                });

            expect(response.status).toBe(400);
            expect(response.body.code).toBe('VALIDATION_ERROR');
        });
    });

    describe('POST /api/auth/login', () => {
        it('should login with correct credentials', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@example.com',
                    password: 'TestPassword123',
                });

            expect(response.status).toBe(200);
            expect(response.body.code).toBe('LOGIN_SUCCESS');
            expect(response.body.data.accessToken).toBeDefined();
        });

        it('should not login with wrong password', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@example.com',
                    password: 'WrongPassword123',
                });

            expect(response.status).toBe(401);
            expect(response.body.code).toBe('INVALID_CREDENTIALS');
        });

        it('should not login with non-existent user', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'nonexistent@example.com',
                    password: 'TestPassword123',
                });

            expect(response.status).toBe(401);
            expect(response.body.code).toBe('INVALID_CREDENTIALS');
        });
    });

    describe('POST /api/auth/refresh', () => {
        it('should refresh tokens successfully', async () => {
            const response = await request(app)
                .post('/api/auth/refresh')
                .send({
                    refreshToken,
                });

            expect(response.status).toBe(200);
            expect(response.body.code).toBe('TOKEN_REFRESHED');
            expect(response.body.data.accessToken).toBeDefined();
            expect(response.body.data.refreshToken).toBeDefined();
        });

        it('should not refresh with invalid token', async () => {
            const response = await request(app)
                .post('/api/auth/refresh')
                .send({
                    refreshToken: 'invalid.token.here',
                });

            expect(response.status).toBe(401);
            expect(response.body.code).toBe('INVALID_REFRESH_TOKEN');
        });
    });
});

describe('Task Endpoints', () => {
    let accessToken;
    let taskId;

    beforeAll(async () => {
        // Register and login user
        const registerResponse = await request(app)
            .post('/api/auth/register')
            .send({
                email: 'tasktest@example.com',
                password: 'TestPassword123',
                full_name: 'Task Test User',
            });

        accessToken = registerResponse.body.data.accessToken;
    });

    describe('POST /api/tasks', () => {
        it('should create a task successfully', async () => {
            const response = await request(app)
                .post('/api/tasks')
                .set('Authorization', `Bearer ${accessToken}`)
                .send({
                    title: 'Test Task',
                    description: 'This is a test task',
                    priority: 'HIGH',
                    project_id: 1,
                    due_date: '2026-12-31T23:59:59Z',
                });

            expect(response.status).toBe(201);
            expect(response.body.code).toBe('TASK_CREATED');
            expect(response.body.data.title).toBe('Test Task');

            taskId = response.body.data.id;
        });

        it('should not create task without authentication', async () => {
            const response = await request(app)
                .post('/api/tasks')
                .send({
                    title: 'Test Task',
                    description: 'This is a test task',
                    priority: 'HIGH',
                    project_id: 1,
                });

            expect(response.status).toBe(401);
            expect(response.body.code).toBe('UNAUTHORIZED');
        });
    });

    describe('GET /api/tasks', () => {
        it('should list tasks with pagination', async () => {
            const response = await request(app)
                .get('/api/tasks?page=1&limit=10')
                .set('Authorization', `Bearer ${accessToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.tasks).toBeDefined();
            expect(response.body.data.pagination).toBeDefined();
            expect(response.body.data.pagination.page).toBe(1);
        });

        it('should filter tasks by status', async () => {
            const response = await request(app)
                .get('/api/tasks?status=TODO')
                .set('Authorization', `Bearer ${accessToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.tasks).toBeDefined();
        });
    });
});
