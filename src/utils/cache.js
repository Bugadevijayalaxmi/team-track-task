const redisClient = require('../config/redis');

/**
 * Cache key generator
 */
const cacheKeys = {
    tasksByAssignee: (userId) => `tasks:assignee:${userId}`,
    tasksByProject: (projectId) => `tasks:project:${projectId}`,
    userTasks: (userId) => `user:tasks:${userId}`,
    organizationTasks: (orgId) => `org:tasks:${orgId}`,
};

/**
 * Get from cache
 */
const getFromCache = async (key) => {
    try {
        const data = await redisClient.get(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.error('Cache get error:', error);
        return null;
    }
};

/**
 * Set to cache with TTL
 */
const setToCache = async (key, value, ttl = 300) => {
    try {
        await redisClient.setEx(key, ttl, JSON.stringify(value));
    } catch (error) {
        console.error('Cache set error:', error);
    }
};

/**
 * Invalidate cache related to task
 * Invalidates all task-related caches that might be affected by task changes
 */
const invalidateTaskCache = async (taskData) => {
    try {
        const keys = [];

        // Invalidate assignee cache
        if (taskData.assignee_id) {
            keys.push(cacheKeys.tasksByAssignee(taskData.assignee_id));
        }

        // Invalidate project cache
        if (taskData.project_id) {
            keys.push(cacheKeys.tasksByProject(taskData.project_id));
        }

        // Invalidate organization cache
        if (taskData.organization_id) {
            keys.push(cacheKeys.organizationTasks(taskData.organization_id));
        }

        // Delete all related cache keys
        if (keys.length > 0) {
            await Promise.all(keys.map((key) => redisClient.del(key)));
            console.log(`🗑️  Invalidated cache keys: ${keys.join(', ')}`);
        }
    } catch (error) {
        console.error('Cache invalidation error:', error);
    }
};

/**
 * Delete specific cache key
 */
const deleteFromCache = async (key) => {
    try {
        await redisClient.del(key);
    } catch (error) {
        console.error('Cache delete error:', error);
    }
};

module.exports = {
    cacheKeys,
    getFromCache,
    setToCache,
    invalidateTaskCache,
    deleteFromCache,
};
