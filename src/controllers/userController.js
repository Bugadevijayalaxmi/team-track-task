const bcrypt = require('bcryptjs');
const pool = require('../config/database');

/**
 * Get all users in organization (ADMIN only)
 */
const getUsers = async (req, res, next) => {
    try {
        const { organizationId } = req.user;
        const { role: userRole } = req.query;

        let query = 'SELECT id, email, full_name, role, created_at FROM users WHERE organization_id = $1';
        const params = [organizationId];

        if (userRole) {
            query += ' AND role = $2';
            params.push(userRole);
        }

        query += ' ORDER BY created_at DESC';

        const result = await pool.query(query, params);

        res.json({
            status: 200,
            code: 'USERS_RETRIEVED',
            message: 'Users retrieved successfully',
            data: result.rows,
        });
    } catch (error) {
        console.error('Get users error:', error);
        next(error);
    }
};

/**
 * Get current user profile
 */
const getCurrentUser = async (req, res, next) => {
    try {
        const { userId } = req.user;

        const result = await pool.query(
            'SELECT id, email, full_name, role, organization_id, created_at FROM users WHERE id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'USER_NOT_FOUND',
                message: 'User not found',
            });
        }

        res.json({
            status: 200,
            code: 'USER_RETRIEVED',
            message: 'User profile retrieved successfully',
            data: result.rows[0],
        });
    } catch (error) {
        console.error('Get current user error:', error);
        next(error);
    }
};

/**
 * Create a new user (ADMIN only)
 */
const createUser = async (req, res, next) => {
    try {
        const { email, password, full_name, role } = req.validatedBody;
        const { organizationId } = req.user;

        // Check if user already exists
        const userExists = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (userExists.rows.length > 0) {
            return res.status(409).json({
                status: 409,
                code: 'USER_ALREADY_EXISTS',
                message: 'Email is already in use',
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const result = await pool.query(
            'INSERT INTO users (organization_id, email, password_hash, full_name, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, email, full_name, role, created_at',
            [organizationId, email, hashedPassword, full_name, role]
        );

        const user = result.rows[0];

        res.status(201).json({
            status: 201,
            code: 'USER_CREATED',
            message: 'User created successfully',
            data: user,
        });
    } catch (error) {
        console.error('Create user error:', error);
        next(error);
    }
};

/**
 * Update user role (ADMIN only)
 */
const updateUserRole = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const { role } = req.body;
        const { organizationId } = req.user;

        // Validate role
        if (!['ADMIN', 'MANAGER', 'MEMBER'].includes(role)) {
            return res.status(400).json({
                status: 400,
                code: 'INVALID_ROLE',
                message: 'Invalid role. Must be ADMIN, MANAGER, or MEMBER',
            });
        }

        // Verify user exists in organization
        const userCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND organization_id = $2',
            [userId, organizationId]
        );

        if (userCheck.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'USER_NOT_FOUND',
                message: 'User not found',
            });
        }

        // Update role
        const result = await pool.query(
            'UPDATE users SET role = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id, email, full_name, role',
            [role, userId]
        );

        res.json({
            status: 200,
            code: 'USER_UPDATED',
            message: 'User role updated successfully',
            data: result.rows[0],
        });
    } catch (error) {
        console.error('Update user role error:', error);
        next(error);
    }
};

/**
 * Delete user (ADMIN only)
 */
const deleteUser = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const { organizationId, userId: currentUserId } = req.user;

        // Cannot delete yourself
        if (parseInt(userId) === currentUserId) {
            return res.status(400).json({
                status: 400,
                code: 'CANNOT_DELETE_SELF',
                message: 'Cannot delete your own account',
            });
        }

        // Verify user exists in organization
        const userCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND organization_id = $2',
            [userId, organizationId]
        );

        if (userCheck.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'USER_NOT_FOUND',
                message: 'User not found',
            });
        }

        // Delete user
        await pool.query('DELETE FROM users WHERE id = $1', [userId]);

        res.json({
            status: 200,
            code: 'USER_DELETED',
            message: 'User deleted successfully',
        });
    } catch (error) {
        console.error('Delete user error:', error);
        next(error);
    }
};

module.exports = {
    getUsers,
    getCurrentUser,
    createUser,
    updateUserRole,
    deleteUser,
};
