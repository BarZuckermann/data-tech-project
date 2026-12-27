import { Hono } from 'hono';
import { requireUser, type AuthEnv } from './auth.js';
import { getItem, type Item } from './items.js';
import { listFaults, listTurns, pickConversation, type Fault } from './messages.js';
import { judge } from './gemini.js';

// The warranty assistant. Gemini judges each problem (gemini.ts). `evaluateClaim`, based on keywords,
// answers instead when Gemini is not set up or fails, and always for expired warranties.
// Both understand English and Hebrew, whichever the app is set to, and always answer in the
// language chosen in the app. The claim letter is written here, from the item's details.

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
  /** The same letter with a line about the item's earlier fault. The app asks the user which one to use. */
  letterRepeat?: string;
  /** Which fault of the item this is (2, 3…). Set together with letterRepeat. */
  faultNumber?: number;
  /** The user's choice, once made. letterRepeat is then gone and `letter` is the chosen one. */
  mentionRepeat?: boolean;
  /** Language of the answer and the letter. */
  lang: Lang;
};

// All words are matched as substrings of the text after `normalize`. A leading or trailing space
// keeps short words from matching inside longer ones (" wet", not "sweater").
const EXCLUDED_EN = [
  // drops and impact
  'dropped', 'drop ', ' fell', 'cracked', 'smashed', 'shattered', 'dented', 'stepped on', 'sat on', 'run over',
  // liquids
  'water', 'spill', 'flood', ' wet', 'soaked', 'submerged', 'moisture', 'coffee on',
  // loss, wear and other people or pets
  'stolen', 'theft', ' lost', 'misplaced', 'cosmetic', 'scratch', 'wear and tear', 'chewed', 'broken by my', 'kid broke', 'child broke',
];
const DEFECTS_EN = [
  // power and charging
  "won't turn on", "doesn't turn on", 'not turning on', "won't start", "doesn't start", 'dead', 'no power', 'lost power', 'battery', 'not charging',
  "won't charge", "doesn't charge", 'dies', 'swollen', 'turns off', 'turning off', 'shuts off', 'shuts down', 'shutting down', 'cuts out',
  'restarts', 'restarting', 'reboot',
  // general failure
  "doesn't work", "won't work", 'not working', 'stopped working', 'stops', 'broken', 'broke down', 'defect', 'fault', 'fails', 'malfunction',
  'error', "doesn't respond", "won't respond", 'not responding', 'unresponsive', 'freezes', 'keeps freezing', 'is frozen', 'crashes', 'crashing',
  'stuck', 'jammed', ' slow', 'loose',
  // screen and sound
  'flicker', 'black screen', 'screen is black', 'blank screen', 'screen is blank', 'dead pixel', 'lines on the screen', 'no picture', 'no image',
  'no sound', 'no audio',
  // noise and movement
  'motor', 'noise', 'noisy', 'clicking', 'buzz', 'rattl', 'grinding', 'squeak', 'humming', 'vibrat', 'shaking', 'not spinning', "doesn't spin", "won't spin",
  // heat, cooling, smell and leaks
  'overheat', 'too hot', 'gets hot', 'getting hot', 'burning smell', 'smells like burning', 'burnt smell', 'smells burnt', 'smoke', 'smoking', 'sparks',
  'not cooling', "doesn't cool", "won't cool", 'not heating', "doesn't heat", "won't heat", 'leak', 'not draining', "doesn't drain", "won't drain",
  'no suction', 'weak suction',
  // connection
  'not connecting', "doesn't connect", "won't connect", "can't connect", 'disconnect', 'lost connection',
];

// Hebrew stems are matched as substrings, so "הסוללה" and "בסוללה" both match "סוללה".
const EXCLUDED_HE = [
  // drops and impact
  'נפל', 'הפלתי', 'הפילו', 'הפילה', 'נפילה', 'נסדק', 'סדק', 'התנפץ', 'התנפצ', 'מנופץ', 'התרסק', 'קיבל מכה', 'קיבלה מכה', 'דרכתי', 'דרכו על', 'ישבתי על',
  // liquids
  ' מים', 'במים', 'למים', 'מהמים', 'נרטב', 'רטוב', 'נשפך', 'שפכתי', 'נוזלים', 'נוזל עליו', 'הצפה',
  // loss, wear and other people or pets
  'נגנב', 'גניבה', 'אבד', 'איבדתי', 'שריטה', 'שריטות', 'נשרט', 'קוסמטי', 'בלאי', 'לעס', 'שברתי', 'שבר את', 'שברה את', 'שברו את',
];
const DEFECTS_HE = [
  // power and charging
  'לא נדלק', 'לא מתחיל', 'אין חשמל', 'סוללה', 'סוללת', 'לא נטען', 'לא טוען', 'נכבה', 'נכבית', 'כבה ', 'התנפח', 'נפוחה', 'מאתחל', 'מופעל מחדש', 'מת ',
  // general failure
  'לא עובד', 'לא פועל', 'הפסיק לעבוד', 'הפסיקה לעבוד', 'מפסיק', 'תקול', 'תקלה', 'פגם', 'פגום', 'מקולקל', 'התקלקל', 'קלקול', 'שבור', 'לא מגיב',
  'קורס', 'שגיאה', 'נתקע', 'תקוע', 'קפא', 'איטי', ' לאט',
  // screen and sound
  'מהבהב', 'הבהוב', 'מסך שחור', 'מסך כבוי', 'אין תמונה', 'פיקסל', 'פסים על המסך', 'קווים על המסך', 'אין קול', 'אין סאונד', 'אין צליל',
  // noise and movement
  'מנוע', 'רעש', 'נקישה', 'נקישות', 'תקתוק', 'זמזום', 'מזמזם', 'מזמזמת', 'חריקה', 'חריקות', 'חורק', 'צפצופ', 'מצפצפ', 'רועד', 'רעידות', 'רטט', 'לא מסתובב',
  // heat, cooling, smell and leaks
  'מתחמם', 'מתחממ', 'התחממות', 'חם מדי', 'חמה מדי', 'ריח שרוף', 'ריח של שרוף', 'ריח חרוך', ' עשן', 'ניצוצות', 'לא מקרר', 'לא מחמם', 'לא מחממ',
  'דולף', 'דולפ', 'דליפ', 'נזילה', 'נזילת', 'לא מנקז', 'לא שואב', 'שאיבה חלשה',
  // connection
  'לא מתחבר', 'מתנתק', 'אין חיבור',
];

// Phrases that contain an excluded word but do not describe excluded damage. They are replaced
// before the excluded words are checked.
const NOT_DAMAGE: RegExp[] = [
  // "it was never dropped", "didn't get wet", "no water"
  /(?:\bnot|\bnever|n't)(?: (?:ever|been|get|got))* (?:drop(?:ped)?|fell|fall(?:en)?|wet|cracked|scratched|spilled|soaked)(?= |[.,!?])/g,
  /\bno (?:water|spills?|scratch(?:es)?|cracks?)\b/g,
  /(?<=\s)ו?לא (?:נפל|הפלתי|הפילו|נרטב|נסדק|נשרט|נשפך|קיבלה? מכה)[א-ת]*/g,
  /(?<=\s)ו?לא (?:נכנסו|נכנס|נשפכו)(?: [א-ת]+)? מים/g,
  // The product itself leaks water (water leaking *into* it is still damage).
  /\bleak(?:s|ing|ed)?(?: out| some)? water\b/g,
  /\bwater (?:is |was |keeps )?leak(?:s|ing|ed)?\b(?! (?:in|into|on|onto|inside)\b)/g,
  /(?:דולף|דולפת|דולפים)(?: (?:ממנו|ממנה|קצת|הרבה))? מים/g,
  /(?:דליפת|נזילת) מים/g,
  /(?<=\s)ה?מים דולפים(?! (?:ל|פנימה|על))/g,
  // Products that use water: "doesn't heat water", "no hot water"
  /\b(?:heat|heating|pump|pumping|drain|draining|dispense|dispensing|boil|boiling|hot|cold) (?:the )?water\b/g,
  /(?:מחמם|מחממת|מקרר|מקררת|מרתיח|מרתיחה|שואב|שואבת|מנקז|מנקזת|מוציא|מוציאה) (?:את ה)?מים/g,
  /(?<=\s)מים (?:חמים|קרים)/g,
  // "lost power", "הסוללה מאבדת טעינה"
  /\blost (?:power|connection|signal|sound|charge)\b/g,
  /מאבדת?/g,
];

/** Lower case, straight apostrophes (phones type curly ones) and one spelling for "does not" / "doesn't". */
function normalize(description: string): string {
  const text = description
    .toLowerCase()
    .replace(/[’‘`´׳]/g, "'")
    .replace(/\bdoes(?: not|nt)\b/g, "doesn't")
    .replace(/\bdo(?: not|nt)\b/g, "don't")
    .replace(/\bwill not\b|\bwont\b/g, "won't")
    .replace(/\bcan(?: ?not|t)\b/g, "can't")
    .replace(/\s+/g, ' ');
  return ` ${text.trim()} `;
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

export function evaluateClaim(item: Item, description: string, lang: Lang, today: string): ClaimResult {
  const text = normalize(description);
  const damageText = NOT_DAMAGE.reduce((rest, phrase) => rest.replace(phrase, ' '), text);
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

  if (includesAny(damageText, EXCLUDED_EN) || includesAny(damageText, EXCLUDED_HE)) {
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
    const end = formatDate(item.endDate, lang);
    const leftText = he
      ? left === 0
        ? 'האחריות מסתיימת היום'
        : `${left === 1 ? 'נותר יום אחד' : `נותרו ${left} ימים`}, עד ${end}`
      : left === 0
        ? 'the warranty ends today'
        : `${left} day${left === 1 ? '' : 's'} left, ending ${end}`;
    return {
      lang,
      verdict: 'covered',
      title: he ? 'כנראה מכוסה' : 'Likely covered',
      explanation: he
        ? `מה שתיארת נשמע כמו פגם ייצור או תקלה בתפקוד, והאחריות שלך עדיין בתוקף (${leftText}). פגמים כאלה מכוסים בדרך כלל. כדאי לשלוח את התביעה בקרוב, לפני שהאחריות מסתיימת.`
        : `What you describe sounds like a manufacturing or performance defect, and your warranty is still active (${leftText}). Defects like this are normally covered. Send the claim soon, before the warranty ends.`,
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

/** `history` is an optional line about an earlier fault (see faultHistory). */
export function buildClaimLetter(item: Item, problem: string, lang: Lang, history: string | null = null): string {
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
          ...(history ? [history, ''] : []),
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
          ...(history ? [history, ''] : []),
          'I kindly ask that you confirm the claim and let me know the next steps for repair or replacement under the terms of the warranty. I can provide the original receipt on request.',
          '',
          'Thank you,',
        ];
  return lines.filter((l) => l !== null).join('\n');
}

/** The date of a moment (ISO, UTC) where the user is, as YYYY-MM-DD. */
function dateIn(moment: string, timeZone: unknown): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: String(timeZone) }).format(new Date(moment));
  } catch {
    return moment.slice(0, 10); // unknown time zone
  }
}

/** The letter's line about the item's latest earlier fault. */
export function faultHistory(last: Fault, lang: Lang, timeZone?: unknown): string {
  const date = formatDate(dateIn(last.createdAt, timeZone), lang);
  const text = last.text.replace(/\s+/g, ' ').trim();
  const problem = text.length > 120 ? `${text.slice(0, 119).trimEnd()}…` : text;
  return lang === 'he'
    ? `זו תקלה מספר ${last.number + 1} במוצר הזה. התקלה הקודמת: ${date}, "${problem}".`
    : `This is issue number ${last.number + 1} with this product. Previous issue: ${date}, "${problem}".`;
}

/** Ends the letter with the user's name, or with a placeholder to fill in when the account has none. */
export function signLetter(letter: string, name: string | undefined, lang: Lang): string {
  return `${letter}\n${name?.trim() || (lang === 'he' ? '[השם שלך]' : '[Your name]')}`;
}

const TITLES: Record<Verdict, Record<Lang, string>> = {
  covered: { he: 'כנראה מכוסה', en: 'Likely covered' },
  unclear: { he: 'אין מספיק פרטים', en: 'Not enough detail' },
  not_covered: { he: 'כנראה לא מכוסה', en: 'Likely not covered' },
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const assistant = new Hono<AuthEnv>();
assistant.use('*', requireUser);

// POST /api/assistant { itemId, description, lang?: 'en' | 'he', today?: 'YYYY-MM-DD', timeZone?, conversation? }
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
  const conversation = await pickConversation(user.id, item.id, body.conversation);
  let result: ClaimResult | undefined;
  let problem = description; // what the letter says is wrong
  if (daysLeft(item, today) >= 0) {
    const earlier = await listTurns(user.id, item.id, conversation);
    const judged = await judge(item, description, lang, earlier);
    if (judged) {
      const { verdict, explanation } = judged;
      // A follow-up such as "since yesterday" says little alone: use the summary of the conversation.
      if (earlier.length > 0 && judged.problem) problem = judged.problem;
      result = { lang, verdict, title: TITLES[verdict][lang], explanation };
      if (verdict === 'covered') result.letter = buildClaimLetter(item, problem, lang);
    }
  }
  result ??= evaluateClaim(item, description, lang, today);
  if (result.letter) {
    result.letter = signLetter(result.letter, user.name, result.lang);
    // A fault in an earlier conversation: offer a second letter that mentions it.
    const last = (await listFaults(user.id, item.id)).filter((f) => f.conversation < conversation).at(-1);
    if (last) {
      const letter = buildClaimLetter(item, problem, lang, faultHistory(last, lang, body.timeZone));
      result.letterRepeat = signLetter(letter, user.name, lang);
      result.faultNumber = last.number + 1;
    }
  }
  return c.json(result);
});
