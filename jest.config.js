module.exports = {
    testEnvironment: 'node',
    coverageDirectory: './coverage',
    collectCoverageFrom: ['src/**/*.js', '!src/config/*.js'],
    testMatch: ['<rootDir>/src/**/__tests__/**/*.js', '<rootDir>/src/**/?(*.)+(spec|test).js'],
    modulePathIgnorePatterns: ['<rootDir>/npm-bootstrap/'],
    setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.js'],
};
