const { verifyAccessToken } = require('../utils/jwt');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({
            status: 401,
            code: 'UNAUTHORIZED',
            message: 'Access token is required',
        });
    }

    try {
        const decoded = verifyAccessToken(token);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            status: 401,
            code: 'INVALID_TOKEN',
            message: error.message,
        });
    }
};

module.exports = authenticateToken;
