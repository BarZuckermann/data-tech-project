import { Hono } from 'hono';
import { sql } from './db.js';
import { requireUser, type AuthEnv } from './auth.js';

export const account = new Hono<AuthEnv>();
account.use('*', requireUser);

// DELETE /api/account → deletes the signed-in user. Every table that holds user data (items, chats,
// settings, and Neon Auth's sessions and password) references neon_auth."user" with ON DELETE
// CASCADE, so this one row takes all of it along. A new table with user data must do the same.
account.delete('/', async (c) => {
  await sql.query(`DELETE FROM neon_auth."user" WHERE id = $1`, [c.get('user').id]);
  return c.body(null, 204);
});
