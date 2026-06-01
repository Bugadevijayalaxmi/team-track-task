// Role hierarchy for permission checking
const rolePermissions = {
    ADMIN: ['read', 'create', 'update', 'delete', 'manage_users'],
    MANAGER: ['read', 'create', 'update', 'manage_tasks'],
    MEMBER: ['read', 'read_own', 'update_own'],
};

/**
 * Middleware factory to check role-based permissions
 * @param {string|string[]} allowedRoles - Role(s) that can access the resource
 * @returns {Function} Express middleware
 */
const authorize = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                status: 401,
                code: 'UNAUTHORIZED',
                message: 'User not authenticated',
            });
        }

        const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

        if (!rolesArray.includes(req.user.role)) {
            return res.status(403).json({
                status: 403,
                code: 'FORBIDDEN',
                message: `Access denied. Required role(s): ${rolesArray.join(', ')}`,
            });
        }

        next();
    };
};

/**
 * Middleware to check if user can manage other users (ADMIN/MANAGER specific)
 */
const authorizeTaskManagement = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            status: 401,
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
        });
    }

    const { role } = req.user;

    // Only ADMIN and MANAGER can manage tasks
    if (!['ADMIN', 'MANAGER'].includes(role)) {
        return res.status(403).json({
            status: 403,
            code: 'FORBIDDEN',
            message: 'Only ADMIN or MANAGER can perform this action',
        });
    }

    next();
};

/**
 * Middleware to check if user can manage users (ADMIN only)
 */
const authorizeUserManagement = authorize('ADMIN');

module.exports = {
    authorize,
    authorizeTaskManagement,
    authorizeUserManagement,
    rolePermissions,
};
