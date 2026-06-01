const pool = require('../config/database');
const { getFromCache, setToCache, invalidateTaskCache } = require('../utils/cache');

/**
 * Status transition rules
 */
const validTransitions = {
    TODO: ['IN_PROGRESS', 'BLOCKED'],
    IN_PROGRESS: ['IN_REVIEW', 'BLOCKED', 'TODO'],
    IN_REVIEW: ['DONE', 'BLOCKED', 'IN_PROGRESS'],
    DONE: [],
    BLOCKED: ['TODO', 'IN_PROGRESS'],
};

/**
 * Create a new task
 */
const createTask = async (req, res, next) => {
    try {
        const { title, description, priority, assignee_id, due_date, project_id } =
            req.validatedBody;
        const { userId, organizationId } = req.user;

        // Verify project exists and belongs to organization
        const projectCheck = await pool.query(
            'SELECT id FROM projects WHERE id = $1 AND organization_id = $2',
            [project_id, organizationId]
        );

        if (projectCheck.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'PROJECT_NOT_FOUND',
                message: 'Project not found',
            });
        }

        // Verify assignee belongs to organization (if provided)
        if (assignee_id) {
            const assigneeCheck = await pool.query(
                'SELECT id FROM users WHERE id = $1 AND organization_id = $2',
                [assignee_id, organizationId]
            );

            if (assigneeCheck.rows.length === 0) {
                return res.status(400).json({
                    status: 400,
                    code: 'INVALID_ASSIGNEE',
                    message: 'Assignee not found in organization',
                });
            }
        }

        const result = await pool.query(
            `INSERT INTO tasks (
        project_id, organization_id, title, description, 
        priority, assignee_id, created_by, due_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
            [
                project_id,
                organizationId,
                title,
                description || null,
                priority,
                assignee_id || null,
                userId,
                due_date || null,
            ]
        );

        const task = result.rows[0];

        // Invalidate cache
        await invalidateTaskCache(task);

        res.status(201).json({
            status: 201,
            code: 'TASK_CREATED',
            message: 'Task created successfully',
            data: task,
        });
    } catch (error) {
        console.error('Create task error:', error);
        next(error);
    }
};

/**
 * Get tasks with pagination and filtering
 */
const getTasks = async (req, res, next) => {
    try {
        const { page = 1, limit = 10, status, priority, assignee } = req.query;
        const { organizationId } = req.user;

        const offset = (page - 1) * limit;

        // Build query
        let query = 'SELECT * FROM tasks WHERE organization_id = $1';
        const params = [organizationId];
        let paramIndex = 2;

        if (status) {
            query += ` AND status = $${paramIndex}`;
            params.push(status);
            paramIndex++;
        }

        if (priority) {
            query += ` AND priority = $${paramIndex}`;
            params.push(priority);
            paramIndex++;
        }

        if (assignee) {
            query += ` AND assignee_id = $${paramIndex}`;
            params.push(assignee);
            paramIndex++;
        }

        // Get total count
        const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as count');
        const countResult = await pool.query(countQuery, params);
        const total = parseInt(countResult.rows[0].count);

        // Get paginated results
        const dataQuery = query + ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        const finalParams = [...params, limit, offset];

        const result = await pool.query(dataQuery, finalParams);

        res.json({
            status: 200,
            code: 'TASKS_RETRIEVED',
            message: 'Tasks retrieved successfully',
            data: {
                tasks: result.rows,
                pagination: {
                    total,
                    page: parseInt(page),
                    limit: parseInt(limit),
                    pages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error) {
        console.error('Get tasks error:', error);
        next(error);
    }
};

/**
 * Get a single task
 */
const getTask = async (req, res, next) => {
    try {
        const { taskId } = req.params;
        const { organizationId } = req.user;

        const result = await pool.query(
            'SELECT * FROM tasks WHERE id = $1 AND organization_id = $2',
            [taskId, organizationId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'TASK_NOT_FOUND',
                message: 'Task not found',
            });
        }

        res.json({
            status: 200,
            code: 'TASK_RETRIEVED',
            message: 'Task retrieved successfully',
            data: result.rows[0],
        });
    } catch (error) {
        console.error('Get task error:', error);
        next(error);
    }
};

/**
 * Update a task
 */
const updateTask = async (req, res, next) => {
    try {
        const { taskId } = req.params;
        const { organizationId, userId, role } = req.user;
        const updates = req.validatedBody;

        // Get current task
        const taskResult = await pool.query(
            'SELECT * FROM tasks WHERE id = $1 AND organization_id = $2',
            [taskId, organizationId]
        );

        if (taskResult.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'TASK_NOT_FOUND',
                message: 'Task not found',
            });
        }

        const currentTask = taskResult.rows[0];

        // Permission check: only assignee or MANAGER/ADMIN can update
        const isAssignee = currentTask.assignee_id === userId;
        const isManager = ['MANAGER', 'ADMIN'].includes(role);

        if (!isAssignee && !isManager) {
            return res.status(403).json({
                status: 403,
                code: 'FORBIDDEN',
                message: 'You can only update tasks assigned to you',
            });
        }

        // Status transition validation
        if (updates.status && updates.status !== currentTask.status) {
            const allowedTransitions = validTransitions[currentTask.status] || [];

            if (!allowedTransitions.includes(updates.status)) {
                return res.status(400).json({
                    status: 400,
                    code: 'INVALID_STATUS_TRANSITION',
                    message: `Cannot transition from ${currentTask.status} to ${updates.status}. Allowed: ${allowedTransitions.join(', ')}`,
                });
            }

            // Only assignee or MANAGER can change status
            if (!isAssignee && !isManager) {
                return res.status(403).json({
                    status: 403,
                    code: 'FORBIDDEN',
                    message: 'Only assignee or manager can change task status',
                });
            }
        }

        // Build update query
        const updateFields = [];
        const updateValues = [];
        let paramIndex = 1;

        Object.keys(updates).forEach((key) => {
            updateFields.push(`${key} = $${paramIndex}`);
            updateValues.push(updates[key]);
            paramIndex++;
        });

        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        updateValues.push(taskId);
        updateValues.push(organizationId);

        const updateQuery = `
      UPDATE tasks 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex} AND organization_id = $${paramIndex + 1}
      RETURNING *
    `;

        const result = await pool.query(updateQuery, updateValues);

        // Invalidate cache
        await invalidateTaskCache(result.rows[0]);

        res.json({
            status: 200,
            code: 'TASK_UPDATED',
            message: 'Task updated successfully',
            data: result.rows[0],
        });
    } catch (error) {
        console.error('Update task error:', error);
        next(error);
    }
};

/**
 * Delete a task
 */
const deleteTask = async (req, res, next) => {
    try {
        const { taskId } = req.params;
        const { organizationId, role } = req.user;

        // Only ADMIN or MANAGER can delete tasks
        if (!['ADMIN', 'MANAGER'].includes(role)) {
            return res.status(403).json({
                status: 403,
                code: 'FORBIDDEN',
                message: 'Only ADMIN or MANAGER can delete tasks',
            });
        }

        const taskResult = await pool.query(
            'SELECT * FROM tasks WHERE id = $1 AND organization_id = $2',
            [taskId, organizationId]
        );

        if (taskResult.rows.length === 0) {
            return res.status(404).json({
                status: 404,
                code: 'TASK_NOT_FOUND',
                message: 'Task not found',
            });
        }

        const task = taskResult.rows[0];

        // Delete task
        await pool.query('DELETE FROM tasks WHERE id = $1', [taskId]);

        // Invalidate cache
        await invalidateTaskCache(task);

        res.json({
            status: 200,
            code: 'TASK_DELETED',
            message: 'Task deleted successfully',
        });
    } catch (error) {
        console.error('Delete task error:', error);
        next(error);
    }
};

module.exports = {
    createTask,
    getTasks,
    getTask,
    updateTask,
    deleteTask,
};
