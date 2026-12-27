import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { serve } from '@hono/node-server';
import { ALLOWED_ORIGINS, NEON_AUTH_BASE_URL, PORT } from './env.js';
import { sql } from './db.js';
import { items } from './items.js';
import { messages } from './messages.js';
import { account } from './account.js';
import { assistant } from './assistant.js';
import { scan } from './scan.js';
import { settings, startReminders } from './reminders.js';

const app = new Hono();

app.use('*', logger());
app.use(
  '/api/*',
  cors({
    // The app sends a Bearer token, not cookies, so a wide origin list is safe. On Railway,
    // ALLOWED_ORIGINS limits it to the frontend of the same environment.
    origin: (origin) => (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin) ? origin : null),
    allowHeaders: ['Authorization', 'Content-Type'],
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    maxAge: 600,
  }),
);

// Railway's health check, and a quick way to see that the database answers.
app.get('/health', async (c) => {
  try {
    await sql.query('SELECT 1');
    return c.json({ ok: true, database: 'up' });
  } catch {
    return c.json({ ok: false, database: 'down' }, 503);
  }
});

// Public settings the app needs before sign-in: where Neon Auth lives for this environment.
app.get('/api/config', (c) => c.json({ authUrl: NEON_AUTH_BASE_URL }));

app.route('/api/items', items);
app.route('/api/items', messages);
app.route('/api/account', account);
app.route('/api/assistant', assistant);
app.route('/api/scan', scan);
app.route('/api/settings', settings);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Something went wrong on the server.' }, 500);
});

serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, (info) => {
  console.log(`Covered AI API listening on port ${info.port}`);
  startReminders();
});
