import { neon } from '@neondatabase/serverless';
import { DATABASE_URL } from './env.js';

/**
 * Neon's serverless driver over HTTPS: one round trip per query, no connection pool to manage.
 * Use parameters ($1, $2…) for every value: `await sql.query('select … where id = $1', [id])`.
 */
export const sql = neon(DATABASE_URL);
