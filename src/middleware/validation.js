const Joi = require('joi');

// Validation schemas
const schemas = {
    // Auth validation
    register: Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().min(8).required(),
        full_name: Joi.string().required(),
    }),

    login: Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().required(),
    }),

    refreshToken: Joi.object({
        refreshToken: Joi.string().required(),
    }),

    // Task validation
    createTask: Joi.object({
        title: Joi.string().min(3).required(),
        description: Joi.string().optional(),
        priority: Joi.string()
            .valid('LOW', 'MEDIUM', 'HIGH')
            .required(),
        assignee_id: Joi.number().integer().optional(),
        due_date: Joi.date().greater('now').optional(),
        project_id: Joi.number().integer().required(),
    }),

    updateTask: Joi.object({
        title: Joi.string().min(3).optional(),
        description: Joi.string().optional(),
        priority: Joi.string()
            .valid('LOW', 'MEDIUM', 'HIGH')
            .optional(),
        assignee_id: Joi.number().integer().optional(),
        due_date: Joi.date().greater('now').optional(),
        status: Joi.string()
            .valid('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED')
            .optional(),
    }),

    // User validation
    createUser: Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().min(8).required(),
        full_name: Joi.string().required(),
        role: Joi.string()
            .valid('ADMIN', 'MANAGER', 'MEMBER')
            .required(),
    }),
};

/**
 * Validation middleware factory
 * @param {string} schemaName - Name of the schema to validate against
 */
const validate = (schemaName) => {
    return (req, res, next) => {
        const schema = schemas[schemaName];

        if (!schema) {
            return res.status(500).json({
                status: 500,
                code: 'INVALID_SCHEMA',
                message: `Validation schema "${schemaName}" not found`,
            });
        }

        const { error, value } = schema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        if (error) {
            const details = error.details.map((err) => ({
                field: err.path.join('.'),
                message: err.message,
            }));

            return res.status(400).json({
                status: 400,
                code: 'VALIDATION_ERROR',
                message: 'Validation failed',
                errors: details,
            });
        }

        req.validatedBody = value;
        next();
    };
};

module.exports = { validate, schemas };
