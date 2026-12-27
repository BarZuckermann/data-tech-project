import { Hono } from 'hono';
import { sql } from './db.js';
import { requireUser, type AuthEnv } from './auth.js';
import { getItem } from './items.js';
import type { ClaimResult } from './assistant.js';

// The saved assistant chat of each item (table chat_messages), split into conversations: one per
// fault. Every query filters by the signed-in user, and the item must be theirs.

/** How many of the latest messages the app gets back. */
const HISTORY_LIMIT = 100;
/** A message after this many quiet days starts a new conversation. Same number in the app's chat screen. */
const NEW_CONVERSATION_DAYS = 30;

type Row = { id: string; role: 'user' | 'ai'; text: string | null; result: ClaimResult | null; conversation: number; created_at: string };

/** A conversation in which the assistant understood the problem: it counts as one fault of the item. */
export type Fault = { conversation: number; number: number; createdAt: string; text: string };

const ISO_UTC = `'YYYY-MM-DD"T"HH24:MI:SS"Z"'`;
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Keeps only the known fields of an answer, or returns undefined when it is not a valid one. */
function parseResult(value: unknown): ClaimResult | undefined {
  const r = (value ?? {}) as Record<string, unknown>;
  const title = str(r.title, 200);
  const explanation = str(r.explanation, 4000);
  const letter = str(r.letter, 10_000);
  const letterRepeat = str(r.letterRepeat, 10_000);
  if (r.verdict !== 'covered' && r.verdict !== 'unclear' && r.verdict !== 'not_covered') return undefined;
  if (!title || !explanation) return undefined;
  return {
    verdict: r.verdict,
    title,
    explanation,
    ...(letter ? { letter } : {}),
    ...(letter && letterRepeat && Number.isInteger(r.faultNumber) ? { letterRepeat, faultNumber: r.faultNumber as number } : {}),
    ...(typeof r.mentionRepeat === 'boolean' ? { mentionRepeat: r.mentionRepeat } : {}),
    lang: r.lang === 'he' ? 'he' : 'en',
  };
}

/** The item's faults so far, oldest first. Each is described by its first covered (or else first understood) question. */
export async function listFaults(userId: string, itemId: string): Promise<Fault[]> {
  const rows = (await sql.query(
    `WITH answers AS (
       SELECT id, conversation, role, created_at, result->>'verdict' AS verdict, lag(text) OVER (ORDER BY id) AS question
       FROM chat_messages WHERE item_id = $1 AND user_id = $2
     )
     SELECT DISTINCT ON (conversation) conversation, question, to_char(created_at AT TIME ZONE 'UTC', ${ISO_UTC}) AS created_at
     FROM answers WHERE role = 'ai' AND verdict <> 'unclear'
     ORDER BY conversation, (verdict = 'covered') DESC, id`,
    [itemId, userId],
  )) as { conversation: number; question: string | null; created_at: string }[];
  return rows.map((r, i) => ({ conversation: r.conversation, number: i + 1, createdAt: r.created_at, text: r.question ?? '' }));
}

/** The last few questions of one conversation with the assistant's explanations, oldest first. */
export async function listTurns(userId: string, itemId: string, conversation: number): Promise<{ question: string; answer: string }[]> {
  const rows = (await sql.query(
    `SELECT question, answer FROM (
       SELECT id, role, result->>'explanation' AS answer, lag(text) OVER (ORDER BY id) AS question
       FROM chat_messages WHERE item_id = $1 AND user_id = $2 AND conversation = $3
     ) t WHERE role = 'ai' AND question IS NOT NULL ORDER BY id DESC LIMIT 4`,
    [itemId, userId, conversation],
  )) as { question: string; answer: string }[];
  return rows.reverse();
}

/**
 * The conversation a new message belongs to. The app asks for the latest one or the next one (a new
 * fault); without a valid number, a long quiet period decides.
 */
export async function pickConversation(userId: string, itemId: string, requested: unknown): Promise<number> {
  const rows = (await sql.query(
    `SELECT conversation, created_at < now() - interval '${NEW_CONVERSATION_DAYS} days' AS quiet
     FROM chat_messages WHERE item_id = $1 AND user_id = $2 ORDER BY id DESC LIMIT 1`,
    [itemId, userId],
  )) as { conversation: number; quiet: boolean }[];
  const last = rows[0];
  if (!last) return 1;
  if (Number.isInteger(requested)) return Math.min(Math.max(requested as number, last.conversation), last.conversation + 1);
  return last.quiet ? last.conversation + 1 : last.conversation;
}

export const messages = new Hono<AuthEnv>();
messages.use('/:id/messages', requireUser);
messages.use('/:id/messages/:messageId', requireUser);

// GET /api/items/:id/messages → the latest messages, oldest first. `fault` is the fault their conversation is about.
messages.get('/:id/messages', async (c) => {
  const user = c.get('user');
  const item = await getItem(user.id, c.req.param('id'));
  if (!item) return c.json({ error: 'Item not found' }, 404);
  const rows = (await sql.query(
    `SELECT id::text AS id, role, text, result, conversation, to_char(created_at AT TIME ZONE 'UTC', ${ISO_UTC}) AS created_at
     FROM chat_messages WHERE item_id = $1 AND user_id = $2 ORDER BY chat_messages.id DESC LIMIT ${HISTORY_LIMIT}`,
    [item.id, user.id],
  )) as Row[];
  const faults = new Map((await listFaults(user.id, item.id)).map((f) => [f.conversation, { number: f.number, text: f.text }]));
  return c.json(
    rows.reverse().map((r) => ({
      savedId: r.id,
      role: r.role,
      ...(r.role === 'user' ? { text: r.text } : { result: r.result }),
      conversation: r.conversation,
      createdAt: r.created_at,
      fault: faults.get(r.conversation),
    })),
  );
});

// POST /api/items/:id/messages { text, result, conversation? } → saves one question and its answer together
messages.post('/:id/messages', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = str(body.text, 2000);
  const result = parseResult(body.result);
  if (!text || !result) return c.json({ error: 'text and result are required' }, 400);
  const item = await getItem(user.id, c.req.param('id'));
  if (!item) return c.json({ error: 'Item not found' }, 404);
  const conversation = await pickConversation(user.id, item.id, body.conversation);
  const rows = (await sql.query(
    `INSERT INTO chat_messages (user_id, item_id, role, text, result, conversation)
     VALUES ($1, $2, 'user', $3, NULL, $5), ($1, $2, 'ai', NULL, $4::jsonb, $5)
     RETURNING id::text AS id, role`,
    [user.id, item.id, text, JSON.stringify(result), conversation],
  )) as { id: string; role: string }[];
  return c.json({ savedId: rows.find((r) => r.role === 'ai')?.id }, 201);
});

// PATCH /api/items/:id/messages/:messageId { mentionRepeat } → the user's choice whether the claim
// letter mentions the earlier fault. Keeps the chosen letter and drops the other one.
messages.patch('/:id/messages/:messageId', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof body.mentionRepeat !== 'boolean') return c.json({ error: 'mentionRepeat must be true or false' }, 400);
  const messageId = c.req.param('messageId');
  const item = /^\d{1,18}$/.test(messageId) ? await getItem(user.id, c.req.param('id')) : undefined;
  if (!item) return c.json({ error: 'Message not found' }, 404);
  const rows = (await sql.query(
    `UPDATE chat_messages
     SET result = (CASE WHEN $4::boolean THEN jsonb_set(result, '{letter}', result->'letterRepeat') ELSE result END)
                  - 'letterRepeat' || jsonb_build_object('mentionRepeat', $4::boolean)
     WHERE id = $1::bigint AND item_id = $2 AND user_id = $3 AND result->'letterRepeat' IS NOT NULL
     RETURNING id::text AS id`,
    [messageId, item.id, user.id, body.mentionRepeat],
  )) as unknown[];
  return rows.length ? c.body(null, 204) : c.json({ error: 'Message not found' }, 404);
});
