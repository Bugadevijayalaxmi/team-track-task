const jwt = require('jsonwebtoken');

const generateTokens = (userId, userRole, organizationId) => {
    const accessToken = jwt.sign(
        {
            userId,
            role: userRole,
            organizationId,
            type: 'access',
        },
        process.env.JWT_SECRET || 'secret',
        {
            expiresIn: process.env.JWT_EXPIRY || '15m',
        }
    );

    const refreshToken = jwt.sign(
        {
            userId,
            organizationId,
            type: 'refresh',
        },
        process.env.JWT_REFRESH_SECRET || 'refresh_secret',
        {
            expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
        }
    );

    return { accessToken, refreshToken };
};

const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, process.env.JWT_SECRET || 'secret');
    } catch (error) {
        throw new Error('Invalid or expired access token');
    }
};

const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'refresh_secret');
    } catch (error) {
        throw new Error('Invalid or expired refresh token');
    }
};

module.exports = {
    generateTokens,
    verifyAccessToken,
    verifyRefreshToken,
};
