const redis = require('redis');
require('dotenv').config();

const client = redis.createClient({
    socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        reconnectStrategy: process.env.NODE_ENV === 'test'
            ? false  // Don't retry in tests
            : (retries) => Math.min(retries * 50, 500),
    },
    password: process.env.REDIS_PASSWORD || undefined,
});

let isUsingMock = false;
const memoryStore = new Map();

const wrapper = {
    get: async (key) => {
        if (isUsingMock) {
            return memoryStore.get(key) || null;
        }
        try {
            return await client.get(key);
        } catch (err) {
            console.error('Redis get error, falling back to memory:', err);
            return memoryStore.get(key) || null;
        }
    },
    setEx: async (key, ttl, value) => {
        if (isUsingMock) {
            memoryStore.set(key, value);
            setTimeout(() => memoryStore.delete(key), ttl * 1000);
            return;
        }
        try {
            await client.setEx(key, ttl, value);
        } catch (err) {
            console.error('Redis setEx error, falling back to memory:', err);
            memoryStore.set(key, value);
            setTimeout(() => memoryStore.delete(key), ttl * 1000);
        }
    },
    del: async (key) => {
        if (isUsingMock) {
            memoryStore.delete(key);
            return;
        }
        try {
            await client.del(key);
        } catch (err) {
            console.error('Redis del error, falling back to memory:', err);
            memoryStore.delete(key);
        }
    },
    on: (event, handler) => {
        client.on(event, handler);
    }
};

client.on('connect', () => {
    console.log('✅ Connected to Redis');
    isUsingMock = false;
});

client.on('error', (err) => {
    console.error('❌ Redis client error', err);
});

// Connect to Redis
client.connect().catch((err) => {
    console.warn('⚠️ Failed to connect to Redis:', err.message);
    console.warn('⚠️ Using robust in-memory store fallback instead of crashing.');
    isUsingMock = true;
});

module.exports = wrapper;
