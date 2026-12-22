import { app, initialize } from '../server/src/app.js';

export default async function handler(req, res) {
  try {
    await initialize();
    return app(req, res);
  } catch (error) {
    console.error('API initialization failed:', error);
    return res.status(503).json({ error: 'Election services are not configured or are temporarily unavailable.' });
  }
}
