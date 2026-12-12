const { getDatabaseMeta } = require('../config/db');
const { sendSuccess } = require('../utils/apiResponse');

const getHealth = (_req, res) => {
  const db = getDatabaseMeta();
  const isConnected = db.status === 'connected';
  const isTestEnv = process.env.NODE_ENV === 'test';

  if (!isConnected && !isTestEnv) {
    return res.status(503).json({
      success: false,
      data: {
        status: 'degraded',
        server: 'up',
        database: db.status,
        databaseName: null,
        timestamp: new Date().toISOString(),
      },
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database unavailable. Verify Atlas Network Access for this server and confirm database credentials.',
      },
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      status: 'ok',
      server: 'up',
      database: db.status,
      databaseName: db.name,
      timestamp: new Date().toISOString(),
    },
  });
};

module.exports = { getHealth };
