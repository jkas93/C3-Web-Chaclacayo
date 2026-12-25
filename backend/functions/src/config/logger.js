const crypto = require('node:crypto');

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
const CURRENT_LEVEL = process.env.LOG_LEVEL || 'INFO';

function shouldLog(level) {
    return (LOG_LEVELS[level] ?? LOG_LEVELS.INFO) >= (LOG_LEVELS[CURRENT_LEVEL] ?? LOG_LEVELS.INFO);
}

function log(level, message, meta) {
    if (!shouldLog(level)) return;
    const timestamp = new Date().toISOString();
    const requestId = meta && meta.requestId ? meta.requestId : crypto.randomUUID();
    const entry = {
        level,
        timestamp,
        requestId,
        message,
        ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'ERROR') {
        console.error(line);
    } else if (level === 'WARN') {
        console.warn(line);
    } else {
        console.log(line);
    }
    return requestId;
}

module.exports = {
    logger: {
        debug: (message, meta) => log('DEBUG', message, meta),
        info: (message, meta) => log('INFO', message, meta),
        warn: (message, meta) => log('WARN', message, meta),
        error: (message, meta) => log('ERROR', message, meta),
    },
    withRequestId: (meta = {}) => ({
        requestId: meta.requestId || crypto.randomUUID(),
        ...meta,
    }),
};
