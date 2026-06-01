require('dotenv').config();
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const userRoutes = require('./routes/users');

const errorHandler = require('./middleware/errorHandler');
const { requestLogger } = require('./middleware/logger');
const initializeDatabase = require('./config/initDb');

const app = express();
const PORT = process.env.PORT || 3000;

// Swagger setup
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Team Task Tracker API',
            version: '1.0.0',
            description: 'REST API for team-based task management with RBAC and caching',
        },
        servers: [
            {
                url: `http://localhost:${PORT}`,
                description: 'Development server',
            },
        ],
        components: {
            securitySchemes: {
                BearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
    },
    apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Middleware
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Swagger docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/users', userRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        status: 404,
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
    });
});

// Error handler (must be last)
app.use(errorHandler);

// Start server only when run directly (not when imported by tests)
if (require.main === module) {
    app.listen(PORT, async () => {
        try {
            // Initialize database schema on startup
            await initializeDatabase();
            console.log(`✅ Server running on http://localhost:${PORT}`);
            console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
        } catch (error) {
            console.error('❌ Failed to start server:', error);
            process.exit(1);
        }
    });
}

module.exports = app;
