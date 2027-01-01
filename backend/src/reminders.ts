import { Hono } from 'hono';
import { sql } from './db.js';
import { requireUser, type AuthEnv } from './auth.js';
import { APP_URL, BREVO_API_KEY, REMINDER_FROM_EMAIL } from './env.js';

// Email reminders 30 and 7 days before a warranty ends, for users who turned them on.
// Sent through Brevo's HTTPS API (Railway blocks plain SMTP on its smaller plans). Without
// BREVO_API_KEY and REMINDER_FROM_EMAIL nothing is sent, and the app hides the switch.

const configured = Boolean(BREVO_API_KEY && REMINDER_FROM_EMAIL);
const TIME_ZONE = 'Asia/Jerusalem';
const SEND_HOURS = [9, 17];
const CHECK_CLOCK_MS = 15 * 60 * 1000;

type Lang = 'he' | 'en';
type Due = { item_id: string; days: number; name: string; end_date: string; left: number; user_id: string; email: string; user_name: string; lang: Lang };

/** Marks the reminders that are due as sent and returns them, so two running servers never both send one. */
async function claimDue(): Promise<Due[]> {
  return (await sql.query(
    `WITH due AS (
       SELECT i.id AS item_id, i.name, i.end_date, i.user_id, u.email, u.name AS user_name, s.lang,
              i.end_date - (now() AT TIME ZONE '${TIME_ZONE}')::date AS days_left
       FROM warranty_items i
       JOIN user_settings s ON s.user_id = i.user_id AND s.reminder_emails
       JOIN neon_auth."user" u ON u.id = i.user_id
       WHERE NOT i.archived
     ), claimed AS (
       INSERT INTO sent_reminders (item_id, days, end_date)
       SELECT item_id, CASE WHEN days_left <= 7 THEN 7 ELSE 30 END, end_date FROM due WHERE days_left BETWEEN 0 AND 30
       ON CONFLICT DO NOTHING
       RETURNING item_id, days
     )
     SELECT d.item_id, c.days, d.name, to_char(d.end_date, 'YYYY-MM-DD') AS end_date, d.days_left AS left, d.user_id, d.email, d.user_name, d.lang
     FROM claimed c JOIN due d USING (item_id) ORDER BY d.user_id, d.end_date`,
  )) as Due[];
}

/** Gives back reminders whose email failed, so the next slot tries them again. */
async function release(items: Due[]): Promise<void> {
  for (const i of items) await sql.query(`DELETE FROM sent_reminders WHERE item_id = $1 AND days = $2 AND end_date = $3`, [i.item_id, i.days, i.end_date]);
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** One email for all of a user's reminders. */
export function buildEmail(items: Pick<Due, 'name' | 'end_date' | 'left' | 'user_name' | 'lang'>[], appUrl: string | undefined): { subject: string; html: string; text: string } {
  const { lang, user_name } = items[0];
  const he = lang === 'he';
  const date = (iso: string) => new Intl.DateTimeFormat(he ? 'he-IL' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  const left = (n: number) => {
    if (n === 0) return he ? 'היום' : 'today';
    if (n === 1) return he ? 'מחר' : 'tomorrow';
    return he ? `בעוד ${n} ${n > 10 ? 'יום' : 'ימים'}` : `in ${n} days`;
  };
  const line = (i: (typeof items)[number]) => (he ? `${i.name}: האחריות מסתיימת ${left(i.left)}, ב-${date(i.end_date)}` : `${i.name}: the warranty ends ${left(i.left)}, on ${date(i.end_date)}`);
  const subject = items.length === 1
    ? he ? `האחריות על ${items[0].name} מסתיימת ${left(items[0].left)}` : `Your ${items[0].name} warranty ends ${left(items[0].left)}`
    : he ? `האחריות על ${items.length} מוצרים מסתיימת בקרוב` : `${items.length} of your warranties end soon`;
  const hello = he ? `שלום ${user_name},` : `Hi ${user_name},`;
  const advice = he ? 'אם משהו לא תקין במוצר, זה הזמן לפנות לחברה.' : 'If something is wrong with the item, now is the time to contact the company.';
  const open = he ? 'לפתיחת Covered AI' : 'Open Covered AI';
  const off = he ? 'התזכורת נשלחה כי הפעלת תזכורות במייל. אפשר לכבות אותן במסך התזכורות באפליקציה.' : 'You get this because you turned on email reminders. You can turn them off on the Reminders screen in the app.';
  const text = [hello, '', ...items.map((i) => `- ${line(i)}`), '', advice, ...(appUrl ? ['', `${open}: ${appUrl}`] : []), '', off].join('\n');
  const html = `<div dir="${he ? 'rtl' : 'ltr'}" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1F2A27;max-width:520px">
<p>${escape(hello)}</p><ul>${items.map((i) => `<li>${escape(line(i))}</li>`).join('')}</ul><p>${escape(advice)}</p>
${appUrl ? `<p><a href="${escape(appUrl)}" style="color:#2F5D50;font-weight:bold">${escape(open)}</a></p>` : ''}
<p style="font-size:13px;color:#6B7571">${escape(off)}</p></div>`;
  return { subject, html, text };
}

async function sendEmail(to: { email: string; name: string }, mail: ReturnType<typeof buildEmail>): Promise<void> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', accept: 'application/json', 'api-key': BREVO_API_KEY! },
    body: JSON.stringify({
      sender: { name: 'Covered AI', email: REMINDER_FROM_EMAIL },
      to: [to.name ? to : { email: to.email }],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Brevo answered ${res.status}`);
}

/** Sends every reminder that is due. Safe to run as often as needed. */
export async function sendDueReminders(): Promise<void> {
  const byUser = new Map<string, Due[]>();
  for (const d of await claimDue()) byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d]);
  for (const items of byUser.values()) {
    try {
      await sendEmail({ email: items[0].email, name: items[0].user_name }, buildEmail(items, APP_URL));
      console.log(`reminder email sent (${items.length} items)`);
    } catch (err) {
      console.error('reminder email failed:', err instanceof Error ? err.message : err);
      await release(items);
    }
  }
}

/** The sending slot (like "2026-12-31 9") that a moment falls in, or undefined outside the sending hours. */
export function sendingSlot(now: Date): string | undefined {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: TIME_ZONE }).format(now));
  return SEND_HOURS.includes(hour) ? `${day} ${hour}` : undefined;
}

/**
 * Sends due reminders twice a day, at SEND_HOURS in Israel. The timer only looks at the clock; the
 * database is asked once per slot, so it can sleep the rest of the day.
 */
export function startReminders(): void {
  if (!configured) {
    console.log('email reminders are off: BREVO_API_KEY or REMINDER_FROM_EMAIL is not set');
    return;
  }
  let lastSlot: string | undefined;
  const check = async () => {
    const slot = sendingSlot(new Date());
    if (!slot || slot === lastSlot) return;
    lastSlot = slot;
    await sendDueReminders().catch((err) => console.error('reminders check failed:', err instanceof Error ? err.message : err));
  };
  void check();
  setInterval(check, CHECK_CLOCK_MS);
}

export const settings = new Hono<AuthEnv>();
settings.use('*', requireUser);

// GET /api/settings → { reminderEmails, available }. `available` is false when no email service is set up.
settings.get('/', async (c) => {
  const rows = (await sql.query(`SELECT reminder_emails FROM user_settings WHERE user_id = $1`, [c.get('user').id])) as { reminder_emails: boolean }[];
  return c.json({ reminderEmails: rows[0]?.reminder_emails ?? false, available: configured });
});

// PATCH /api/settings { reminderEmails, lang } → the emails are written in `lang`
settings.patch('/', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof body.reminderEmails !== 'boolean') return c.json({ error: 'reminderEmails must be true or false' }, 400);
  // Update only: the row is created with the user's first items (see items.ts).
  const rows = (await sql.query(
    `UPDATE user_settings SET reminder_emails = $2, lang = $3 WHERE user_id = $1 RETURNING user_id`,
    [c.get('user').id, body.reminderEmails, body.lang === 'en' ? 'en' : 'he'],
  )) as unknown[];
  return rows.length ? c.body(null, 204) : c.json({ error: 'Open your vault first' }, 409);
});
