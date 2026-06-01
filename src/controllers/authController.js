const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');

/**
 * Register a new user
 */
const register = async (req, res, next) => {
    try {
        const { email, password, full_name } = req.validatedBody;

        // Check if user already exists
        const userExists = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (userExists.rows.length > 0) {
            return res.status(409).json({
                status: 409,
                code: 'USER_ALREADY_EXISTS',
                message: 'Email is already registered',
            });
        }

        // Get or create default organization
        let orgId = 1;
        const orgCheck = await pool.query(
            'SELECT id FROM organizations WHERE name = $1',
            ['default-org']
        );

        if (orgCheck.rows.length === 0) {
            const newOrg = await pool.query(
                'INSERT INTO organizations (name) VALUES ($1) RETURNING id',
                ['default-org']
            );
            orgId = newOrg.rows[0].id;
        } else {
            orgId = orgCheck.rows[0].id;
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user (first user is ADMIN, others are MEMBER)
        const userCount = await pool.query(
            'SELECT COUNT(*) FROM users WHERE organization_id = $1',
            [orgId]
        );
        const role = userCount.rows[0].count === '0' ? 'ADMIN' : 'MEMBER';

        const result = await pool.query(
            'INSERT INTO users (organization_id, email, password_hash, full_name, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, email, full_name, role',
            [orgId, email, hashedPassword, full_name, role]
        );

        const user = result.rows[0];

        // Generate tokens
        const { accessToken, refreshToken } = generateTokens(user.id, user.role, orgId);

        res.status(201).json({
            status: 201,
            code: 'USER_CREATED',
            message: 'User registered successfully',
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    full_name: user.full_name,
                    role: user.role,
                },
                accessToken,
                refreshToken,
            },
        });
    } catch (error) {
        console.error('Registration error:', error);
        next(error);
    }
};

/**
 * Login user
 */
const login = async (req, res, next) => {
    try {
        const { email, password } = req.validatedBody;

        // Find user
        const result = await pool.query(
            'SELECT id, email, full_name, role, organization_id, password_hash FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                status: 401,
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid email or password',
            });
        }

        const user = result.rows[0];

        // Verify password
        const passwordMatch = await bcrypt.compare(password, user.password_hash);

        if (!passwordMatch) {
            return res.status(401).json({
                status: 401,
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid email or password',
            });
        }

        // Generate tokens
        const { accessToken, refreshToken } = generateTokens(
            user.id,
            user.role,
            user.organization_id
        );

        res.json({
            status: 200,
            code: 'LOGIN_SUCCESS',
            message: 'Login successful',
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    full_name: user.full_name,
                    role: user.role,
                },
                accessToken,
                refreshToken,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        next(error);
    }
};

/**
 * Refresh access token
 */
const refresh = async (req, res, next) => {
    try {
        const { refreshToken } = req.validatedBody;

        // Verify refresh token
        const decoded = verifyRefreshToken(refreshToken);

        // Get user to confirm role
        const result = await pool.query(
            'SELECT id, email, full_name, role FROM users WHERE id = $1',
            [decoded.userId]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                status: 401,
                code: 'USER_NOT_FOUND',
                message: 'User not found',
            });
        }

        const user = result.rows[0];

        // Generate new tokens
        const { accessToken, refreshToken: newRefreshToken } = generateTokens(
            user.id,
            user.role,
            decoded.organizationId
        );

        res.json({
            status: 200,
            code: 'TOKEN_REFRESHED',
            message: 'Tokens refreshed successfully',
            data: {
                accessToken,
                refreshToken: newRefreshToken,
            },
        });
    } catch (error) {
        console.error('Refresh token error:', error);
        return res.status(401).json({
            status: 401,
            code: 'INVALID_REFRESH_TOKEN',
            message: error.message,
        });
    }
};

module.exports = {
    register,
    login,
    refresh,
};
