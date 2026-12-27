import { Hono } from 'hono';
import { sql } from './db.js';
import { requireUser, type AuthEnv } from './auth.js';
import { getItem } from './items.js';
import type { ClaimResult } from './assistant.js';

// The saved assistant chat of each item (table chat_messages). Every query filters by the
// signed-in user, and the item must be theirs.

/** How many of the latest messages the app gets back. */
const HISTORY_LIMIT = 100;

type Row = { role: 'user' | 'ai'; text: string | null; result: ClaimResult | null };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Keeps only the known fields of an answer, or returns undefined when it is not a valid one. */
function parseResult(value: unknown): ClaimResult | undefined {
  const r = (value ?? {}) as Record<string, unknown>;
  const title = str(r.title, 200);
  const explanation = str(r.explanation, 4000);
  const letter = str(r.letter, 10_000);
  if (r.verdict !== 'covered' && r.verdict !== 'unclear' && r.verdict !== 'not_covered') return undefined;
  if (!title || !explanation) return undefined;
  return { verdict: r.verdict, title, explanation, ...(letter ? { letter } : {}), lang: r.lang === 'he' ? 'he' : 'en' };
}

export const messages = new Hono<AuthEnv>();
messages.use('/:id/messages', requireUser);

// GET /api/items/:id/messages → the latest messages, oldest first
messages.get('/:id/messages', async (c) => {
  const user = c.get('user');
  const item = await getItem(user.id, c.req.param('id'));
  if (!item) return c.json({ error: 'Item not found' }, 404);
  const rows = (await sql.query(
    `SELECT role, text, result FROM chat_messages WHERE item_id = $1 AND user_id = $2 ORDER BY id DESC LIMIT ${HISTORY_LIMIT}`,
    [item.id, user.id],
  )) as Row[];
  return c.json(rows.reverse().map((r) => (r.role === 'user' ? { role: r.role, text: r.text } : { role: r.role, result: r.result })));
});

// POST /api/items/:id/messages { text, result } → saves one question and its answer together
messages.post('/:id/messages', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = str(body.text, 2000);
  const result = parseResult(body.result);
  if (!text || !result) return c.json({ error: 'text and result are required' }, 400);
  const item = await getItem(user.id, c.req.param('id'));
  if (!item) return c.json({ error: 'Item not found' }, 404);
  await sql.query(
    `INSERT INTO chat_messages (user_id, item_id, role, text, result)
     VALUES ($1, $2, 'user', $3, NULL), ($1, $2, 'ai', NULL, $4::jsonb)`,
    [user.id, item.id, text, JSON.stringify(result)],
  );
  return c.body(null, 201);
});
