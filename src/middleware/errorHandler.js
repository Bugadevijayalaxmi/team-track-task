const errorHandler = (err, req, res, next) => {
    console.error('❌ Error:', err);

    // Default error response
    let statusCode = err.statusCode || 500;
    let code = err.code || 'INTERNAL_SERVER_ERROR';
    let message = err.message || 'An unexpected error occurred';

    // Handle validation errors
    if (err.details && err.details.length > 0) {
        statusCode = 400;
        code = 'VALIDATION_ERROR';
        message = err.details.map((d) => d.message).join(', ');
    }

    res.status(statusCode).json({
        status: statusCode,
        code,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
};

module.exports = errorHandler;
