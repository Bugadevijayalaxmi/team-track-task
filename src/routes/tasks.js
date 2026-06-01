const express = require('express');
const taskController = require('../controllers/taskController');
const authenticateToken = require('../middleware/authenticate');
const { authorize, authorizeTaskManagement } = require('../middleware/rbac');
const { validate } = require('../middleware/validation');

const router = express.Router();

// Apply authentication to all routes
router.use(authenticateToken);

/**
 * @swagger
 * /api/tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH]
 *               assignee_id:
 *                 type: number
 *               due_date:
 *                 type: string
 *                 format: date-time
 *               project_id:
 *                 type: number
 *     responses:
 *       201:
 *         description: Task created successfully
 */
router.post('/', validate('createTask'), taskController.createTask);

/**
 * @swagger
 * /api/tasks:
 *   get:
 *     summary: Get all tasks with pagination and filtering
 *     tags: [Tasks]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *       - in: query
 *         name: assignee
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Tasks retrieved successfully
 */
router.get('/', taskController.getTasks);

/**
 * @swagger
 * /api/tasks/{taskId}:
 *   get:
 *     summary: Get a single task
 *     tags: [Tasks]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Task retrieved successfully
 */
router.get('/:taskId', taskController.getTask);

/**
 * @swagger
 * /api/tasks/{taskId}:
 *   patch:
 *     summary: Update a task
 *     tags: [Tasks]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: number
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               priority:
 *                 type: string
 *               status:
 *                 type: string
 *               assignee_id:
 *                 type: number
 *     responses:
 *       200:
 *         description: Task updated successfully
 */
router.patch('/:taskId', validate('updateTask'), taskController.updateTask);

/**
 * @swagger
 * /api/tasks/{taskId}:
 *   delete:
 *     summary: Delete a task
 *     tags: [Tasks]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Task deleted successfully
 */
router.delete('/:taskId', taskController.deleteTask);

module.exports = router;
