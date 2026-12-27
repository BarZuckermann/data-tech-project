import { Hono } from 'hono';
import { requireUser, type AuthEnv } from './auth.js';
import { getItem, type Item } from './items.js';

// The warranty assistant. PROTOTYPE: a keyword-based stand-in for the real AI, now on the server
// so the app holds no claim logic. Replace `evaluateClaim` with a call to a model later.
// It understands English and Hebrew, and answers in Hebrew when the user writes Hebrew or the
// app is in Hebrew.

export type Lang = 'en' | 'he';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return lang === 'he' ? `${d} ב${MONTHS_HE[m - 1]} ${y}` : `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** Whole days from `today` (YYYY-MM-DD) to the item's end date; negative once it has ended. */
function daysLeft(item: Pick<Item, 'endDate'>, today: string): number {
  const ms = Date.parse(`${item.endDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export type Verdict = 'covered' | 'unclear' | 'not_covered';

export type ClaimResult = {
  verdict: Verdict;
  title: string;
  explanation: string;
  letter?: string;
  /** Language of the answer and the letter. */
  lang: Lang;
};

const EXCLUDED_EN = ['dropped', 'drop ', 'fell', 'water', 'spill', 'spilled', 'cracked', 'smashed', 'flood', 'stolen', 'lost', 'cosmetic', 'scratch'];
const DEFECTS_EN = [
  'battery', 'motor', 'noise', 'clicking', 'buzz', 'overheat', 'wont turn on', "won't turn on", 'not turning on', 'dead',
  'stopped working', 'stops', 'no power', 'screen flicker', 'flicker', 'leak', 'broken', 'defect', 'not charging', 'dies', 'fails', 'malfunction',
];

// Hebrew stems are matched as substrings, so "הסוללה" and "בסוללה" both match "סוללה".
const EXCLUDED_HE = [
  'נפל', 'הפלתי', 'הפילו', 'נפילה', ' מים', 'במים', 'למים', 'מהמים', 'נרטב', 'רטוב', 'נשפך', 'שפכתי', 'נוזלים', 'נוזל עליו', 'נסדק', 'סדק', 'התנפץ', 'מנופץ',
  'הצפה', 'נגנב', 'גניבה', 'אבד', 'איבדתי', 'שריטה', 'שריטות', 'נשרט', 'קוסמטי',
];
const DEFECTS_HE = [
  'סוללה', 'סוללת', 'מנוע', 'רעש', 'נקישה', 'נקישות', 'תקתוק', 'זמזום', 'מזמזם', 'מתחמם', 'התחממות', 'לא נדלק', 'לא נדלקת',
  'לא עובד', 'לא עובדת', 'הפסיק לעבוד', 'הפסיקה לעבוד', 'מפסיק', 'מפסיקה', 'אין חשמל', 'מהבהב', 'מהבהבת', 'הבהוב', 'דולף',
  'דולפת', 'דליפה', 'תקול', 'תקולה', 'תקלה', 'פגם', 'פגום', 'לא נטען', 'לא נטענת', 'נכבה', 'נכבית', 'מת ', 'קורס',
  'קורסת', 'מקולקל', 'מקולקלת', 'שבור', 'שבורה', 'לא מגיב', 'לא מגיבה',
];

const HEBREW = /[֐-׿]/;

/** True when the text contains Hebrew letters. */
export function hasHebrew(text: string): boolean {
  return HEBREW.test(text);
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

export function evaluateClaim(item: Item, description: string, appLang: Lang, today: string): ClaimResult {
  const lang: Lang = hasHebrew(description) || appLang === 'he' ? 'he' : 'en';
  const text = ` ${description.toLowerCase()} `;
  const left = daysLeft(item, today);
  const he = lang === 'he';

  if (left < 0) {
    return {
      lang,
      verdict: 'not_covered',
      title: he ? 'כנראה לא מכוסה' : 'Likely not covered',
      explanation: he
        ? `האחריות על ${item.name} הסתיימה ב-${formatDate(item.endDate, lang)}, ולכן כנראה כבר אי אפשר להגיש תביעת אחריות רגילה ליצרן. ייתכן שחוקי הגנת הצרכן או מדיניות החנות עדיין חלים, כך שכדאי לבדוק.`
        : `The warranty for ${item.name} ended on ${formatDate(item.endDate, lang)}, so a standard manufacturer claim is probably no longer possible. Consumer-protection rules or a store policy may still apply, so it is worth checking.`,
    };
  }

  if (includesAny(text, EXCLUDED_EN) || includesAny(text, EXCLUDED_HE)) {
    return {
      lang,
      verdict: 'not_covered',
      title: he ? 'כנראה לא מכוסה' : 'Likely not covered',
      explanation: he
        ? 'נזק מנפילה, מנוזלים, מאובדן או מבלאי קוסמטי בדרך כלל לא נכלל באחריות היצרן, שמכסה פגמים בחומרים ובייצור. כדאי לבדוק את התנאים המדויקים מול היצרן.'
        : 'Damage from drops, liquids, loss or cosmetic wear is usually excluded from a manufacturer warranty, which covers defects in materials and workmanship. Check the exact terms with the manufacturer.',
    };
  }

  if (includesAny(text, DEFECTS_EN) || includesAny(text, DEFECTS_HE)) {
    const leftText = he
      ? left === 1
        ? 'נותר יום אחד'
        : `נותרו ${left} ימים`
      : `${left} day${left === 1 ? '' : 's'} left`;
    return {
      lang,
      verdict: 'covered',
      title: he ? 'כנראה מכוסה' : 'Likely covered',
      explanation: he
        ? `מה שתיארת נשמע כמו פגם ייצור או תקלה בתפקוד, והאחריות שלך עדיין בתוקף (${leftText}, עד ${formatDate(item.endDate, lang)}). פגמים כאלה מכוסים בדרך כלל. כדאי לשלוח את התביעה בקרוב, לפני שהאחריות מסתיימת.`
        : `What you describe sounds like a manufacturing or performance defect, and your warranty is still active (${leftText}, ending ${formatDate(item.endDate, lang)}). Defects like this are normally covered. Send the claim soon, before the warranty ends.`,
      letter: buildClaimLetter(item, description.trim(), lang),
    };
  }

  return {
    lang,
    verdict: 'unclear',
    title: he ? 'אין מספיק פרטים' : 'Not enough detail',
    explanation: he
      ? 'מהתיאור הזה לא הצלחתי להבין אם מדובר בפגם. נסו להוסיף מה קורה, מתי זה התחיל, והאם הפריט נפל או נחשף לנוזלים.'
      : 'I could not tell from this description whether the problem is a defect. Try adding what happens, when it started, and whether the item was dropped or exposed to liquid.',
  };
}

export function buildClaimLetter(item: Item, problem: string, lang: Lang): string {
  const recipient = [item.brand, item.store].filter(Boolean).join(' / ');
  const lines: (string | null)[] =
    lang === 'he'
      ? [
          recipient ? `לכבוד: שירות הלקוחות של ${recipient}` : 'לכבוד: שירות הלקוחות',
          '',
          `הנדון: תביעת אחריות – ${item.name}${item.model ? ` (דגם ${item.model})` : ''}`,
          '',
          'שלום רב,',
          '',
          'אני פונה אליכם בבקשה לממש את האחריות על המוצר שלהלן, שעדיין נמצא בתקופת האחריות.',
          '',
          `מוצר: ${item.name}`,
          item.brand ? `מותג: ${item.brand}` : null,
          item.model ? `דגם: ${item.model}` : null,
          item.serial ? `מספר סידורי: ${item.serial}` : null,
          item.store ? `נרכש ב: ${item.store}` : null,
          `תאריך רכישה: ${formatDate(item.purchaseDate, lang)}`,
          `תקופת האחריות: ${item.warrantyMonths === 1 ? 'חודש אחד' : `${item.warrantyMonths} חודשים`}, בתוקף עד ${formatDate(item.endDate, lang)}`,
          '',
          'תיאור התקלה:',
          problem,
          '',
          'אבקש לאשר את הפנייה ולעדכן אותי בשלבים הבאים לתיקון או להחלפה בהתאם לתנאי האחריות. אשמח לצרף את הקבלה המקורית לפי הצורך.',
          '',
          'בתודה,',
        ]
      : [
          recipient ? `To: ${recipient} Customer Service` : 'To: Customer Service',
          '',
          `Subject: Warranty claim - ${item.name}${item.model ? ` (Model ${item.model})` : ''}`,
          '',
          'Hello,',
          '',
          'I am writing to submit a warranty claim for the product below, which is still under warranty.',
          '',
          `Product: ${item.name}`,
          item.brand ? `Brand: ${item.brand}` : null,
          item.model ? `Model: ${item.model}` : null,
          item.serial ? `Serial number: ${item.serial}` : null,
          item.store ? `Purchased from: ${item.store}` : null,
          `Date of purchase: ${formatDate(item.purchaseDate, lang)}`,
          `Warranty: ${item.warrantyMonths} month${item.warrantyMonths === 1 ? '' : 's'}, valid until ${formatDate(item.endDate, lang)}`,
          '',
          'Description of the problem:',
          problem,
          '',
          'I kindly ask that you confirm the claim and let me know the next steps for repair or replacement under the terms of the warranty. I can provide the original receipt on request.',
          '',
          'Thank you,',
        ];
  return lines.filter((l) => l !== null).join('\n');
}

/** Ends the letter with the user's name, or with a placeholder to fill in when the account has none. */
export function signLetter(letter: string, name: string | undefined, lang: Lang): string {
  return `${letter}\n${name?.trim() || (lang === 'he' ? '[השם שלך]' : '[Your name]')}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const assistant = new Hono<AuthEnv>();
assistant.use('*', requireUser);

// POST /api/assistant { itemId, description, lang?: 'en' | 'he', today?: 'YYYY-MM-DD' }
assistant.post('/', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
  if (!description) return c.json({ error: 'description is required' }, 400);
  const item = await getItem(user.id, String(body.itemId ?? ''));
  if (!item) return c.json({ error: 'Item not found' }, 404);
  const lang: Lang = body.lang === 'he' ? 'he' : 'en';
  // The app sends its own "today": the date on the user's device, which can differ from the server's (UTC).
  const today = typeof body.today === 'string' && ISO_DATE.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const result = evaluateClaim(item, description, lang, today);
  if (result.letter) result.letter = signLetter(result.letter, user.name, result.lang);
  return c.json(result);
});
