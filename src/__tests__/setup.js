// Test environment setup
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_12345';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345';
process.env.DB_NAME = 'team_task_tracker_test';

const initializeDatabase = require('../config/initDb');
const pool = require('../config/database');

beforeAll(async () => {
    // Ensure DB is initialized
    await initializeDatabase();
    
    // Truncate tables for a clean, repeatable test state
    await pool.query('TRUNCATE tasks, projects, users, organizations RESTART IDENTITY CASCADE');
});

afterAll(async () => {
    // Close pg pool connection to avoid Jest hanging
    await pool.end();
});
