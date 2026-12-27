import { Hono } from 'hono';
import { sql } from './db.js';
import { requireUser, type AuthEnv } from './auth.js';
import { SEED_ITEMS } from './seed.js';

/** An item as the app sees it (camelCase). */
export type Item = {
  id: string;
  name: string;
  brand: string;
  model?: string;
  serial?: string;
  store?: string;
  /** Price paid, in shekels. */
  price?: number;
  purchaseDate: string;
  warrantyMonths: number;
  endDate: string;
  archived: boolean;
  receiptUri?: string;
  receiptMime?: string;
};

type Row = {
  id: string;
  name: string;
  brand: string;
  model: string | null;
  serial: string | null;
  store: string | null;
  price: string | null; // numeric comes back as a string
  purchase_date: string;
  warranty_months: number;
  end_date: string;
  archived: boolean;
  receipt_uri: string | null;
  receipt_mime: string | null;
};

// Dates come back as YYYY-MM-DD strings (to_char), never as JS Dates shifted by time zones.
const COLUMNS = `id, name, brand, model, serial, store, price,
  to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, warranty_months,
  to_char(end_date, 'YYYY-MM-DD') AS end_date, archived, receipt_uri, receipt_mime`;

export function fromRow(r: Row): Item {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand,
    model: r.model ?? undefined,
    serial: r.serial ?? undefined,
    store: r.store ?? undefined,
    price: r.price === null ? undefined : Number(r.price),
    purchaseDate: r.purchase_date,
    warrantyMonths: r.warranty_months,
    endDate: r.end_date,
    archived: r.archived,
    receiptUri: r.receipt_uri ?? undefined,
    receiptMime: r.receipt_mime ?? undefined,
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
const optional = (v: unknown, max = 200) => {
  const s = text(v, max);
  return s ? s : null;
};

/** Validates a body for create (all required fields) or update (only the fields sent). */
function parseItem(body: Record<string, unknown>, partial: boolean): { values: Record<string, unknown> } | { error: string } {
  const values: Record<string, unknown> = {};
  const has = (k: string) => k in body;

  if (!partial || has('name')) {
    const name = text(body.name);
    if (!name) return { error: 'name is required' };
    values.name = name;
  }
  if (!partial || has('brand')) values.brand = text(body.brand) ?? '';
  for (const [key, col] of [['model', 'model'], ['serial', 'serial'], ['store', 'store']] as const) {
    if (!partial || has(key)) values[col] = optional(body[key]);
  }
  for (const [key, col] of [['purchaseDate', 'purchase_date'], ['endDate', 'end_date']] as const) {
    if (!partial || has(key)) {
      const v = text(body[key], 10);
      if (!v || !ISO_DATE.test(v)) return { error: `${key} must be YYYY-MM-DD` };
      values[col] = v;
    }
  }
  if (!partial || has('price')) {
    const raw = body.price;
    if (raw === undefined || raw === null || raw === '') values.price = null;
    else {
      const p = Number(raw);
      if (!Number.isFinite(p) || p < 0 || p > 10_000_000) return { error: 'price must be a number from 0 to 10,000,000' };
      values.price = Math.round(p * 100) / 100;
    }
  }
  if (!partial || has('warrantyMonths')) {
    const m = Number(body.warrantyMonths);
    if (!Number.isInteger(m) || m < 1 || m > 240) return { error: 'warrantyMonths must be a whole number from 1 to 240' };
    values.warranty_months = m;
  }
  if (has('archived')) values.archived = Boolean(body.archived);
  else if (!partial) values.archived = false;
  if (!partial || has('receiptUri')) values.receipt_uri = optional(body.receiptUri, 4000);
  if (!partial || has('receiptMime')) values.receipt_mime = optional(body.receiptMime, 100);
  return { values };
}

async function insertItem(userId: string, values: Record<string, unknown>): Promise<Item> {
  const cols = Object.keys(values);
  const params = cols.map((_, i) => `$${i + 2}`);
  const rows = (await sql.query(
    `INSERT INTO warranty_items (user_id, ${cols.join(', ')}) VALUES ($1, ${params.join(', ')}) RETURNING ${COLUMNS}`,
    [userId, ...cols.map((c) => values[c])],
  )) as Row[];
  return fromRow(rows[0]);
}

/** Loads one item that belongs to this user, or undefined. */
export async function getItem(userId: string, id: string): Promise<Item | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const rows = (await sql.query(`SELECT ${COLUMNS} FROM warranty_items WHERE id = $1 AND user_id = $2`, [id, userId])) as Row[];
  return rows[0] ? fromRow(rows[0]) : undefined;
}

export const items = new Hono<AuthEnv>();
items.use('*', requireUser);

// List the user's items. A brand-new user gets the sample items once, so every screen has content.
items.get('/', async (c) => {
  const user = c.get('user');
  const first = (await sql.query(
    `INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING RETURNING user_id`,
    [user.id],
  )) as unknown[];
  if (first.length > 0) {
    // Only an empty vault gets the samples (accounts from before the API already have items).
    const [{ count }] = (await sql.query(`SELECT count(*)::int AS count FROM warranty_items WHERE user_id = $1`, [user.id])) as { count: number }[];
    if (count === 0) for (const seed of SEED_ITEMS) await insertItem(user.id, { ...seed, archived: false });
  }
  const rows = (await sql.query(
    `SELECT ${COLUMNS} FROM warranty_items WHERE user_id = $1 ORDER BY end_date ASC, created_at ASC`,
    [user.id],
  )) as Row[];
  return c.json(rows.map(fromRow));
});

items.post('/', async (c) => {
  const user = c.get('user');
  const parsed = parseItem((await c.req.json().catch(() => ({}))) as Record<string, unknown>, false);
  if ('error' in parsed) return c.json({ error: parsed.error }, 400);
  return c.json(await insertItem(user.id, parsed.values), 201);
});

items.patch('/:id', async (c) => {
  const user = c.get('user');
  const parsed = parseItem((await c.req.json().catch(() => ({}))) as Record<string, unknown>, true);
  if ('error' in parsed) return c.json({ error: parsed.error }, 400);
  const cols = Object.keys(parsed.values);
  if (cols.length === 0) return c.json({ error: 'Nothing to update' }, 400);
  if (!(await getItem(user.id, c.req.param('id')))) return c.json({ error: 'Item not found' }, 404);
  const sets = cols.map((col, i) => `${col} = $${i + 3}`);
  const rows = (await sql.query(
    `UPDATE warranty_items SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING ${COLUMNS}`,
    [c.req.param('id'), user.id, ...cols.map((col) => parsed.values[col])],
  )) as Row[];
  return c.json(fromRow(rows[0]));
});

items.delete('/:id', async (c) => {
  const user = c.get('user');
  if (!(await getItem(user.id, c.req.param('id')))) return c.json({ error: 'Item not found' }, 404);
  await sql.query(`DELETE FROM warranty_items WHERE id = $1 AND user_id = $2`, [c.req.param('id'), user.id]);
  return c.body(null, 204);
});
