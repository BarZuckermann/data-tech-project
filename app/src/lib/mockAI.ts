import { daysLeft, formatDate, WarrantyItem } from './warranty';
import { getLang, Lang } from '../i18n';

// PROTOTYPE ONLY: this is a keyword-based stand-in for the real warranty AI.
// No network calls and no API keys. Replace `evaluateClaim` with a backend call later.
// It understands English and Hebrew. It answers in Hebrew when the user writes Hebrew
// (or the app is in Hebrew), and in English otherwise.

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

export function evaluateClaim(item: WarrantyItem, description: string): ClaimResult {
  const lang: Lang = hasHebrew(description) || getLang() === 'he' ? 'he' : 'en';
  const text = ` ${description.toLowerCase()} `;
  const left = daysLeft(item);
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

export function buildClaimLetter(item: WarrantyItem, problem: string, lang: Lang = getLang()): string {
  const lines =
    lang === 'he'
      ? [
          `לכבוד: שירות הלקוחות של ${item.brand}` + (item.store ? ` / ${item.store}` : ''),
          '',
          `הנדון: תביעת אחריות – ${item.name}${item.model ? ` (דגם ${item.model})` : ''}`,
          '',
          'שלום רב,',
          '',
          'אני פונה אליכם בבקשה לממש את האחריות על המוצר שלהלן, שעדיין נמצא בתקופת האחריות.',
          '',
          `מוצר: ${item.name}`,
          item.model ? `דגם: ${item.model}` : '',
          item.serial ? `מספר סידורי: ${item.serial}` : '',
          item.store ? `נרכש ב: ${item.store}` : '',
          `תאריך רכישה: ${formatDate(item.purchaseDate, lang)}`,
          `האחריות בתוקף עד: ${formatDate(item.endDate, lang)}`,
          '',
          'תיאור התקלה:',
          problem,
          '',
          'אבקש לאשר את הפנייה ולעדכן אותי בשלבים הבאים לתיקון או להחלפה בהתאם לתנאי האחריות. אשמח לצרף את הקבלה המקורית לפי הצורך.',
          '',
          'בתודה,',
        ]
      : [
          `To: ${item.brand} Customer Service` + (item.store ? ` / ${item.store}` : ''),
          '',
          `Subject: Warranty claim - ${item.name}${item.model ? ` (Model ${item.model})` : ''}`,
          '',
          'Hello,',
          '',
          'I am writing to submit a warranty claim for the product below, which is still under warranty.',
          '',
          `Product: ${item.name}`,
          item.model ? `Model: ${item.model}` : '',
          item.serial ? `Serial number: ${item.serial}` : '',
          item.store ? `Purchased from: ${item.store}` : '',
          `Date of purchase: ${formatDate(item.purchaseDate, lang)}`,
          `Warranty ends: ${formatDate(item.endDate, lang)}`,
          '',
          'Description of the problem:',
          problem,
          '',
          'I kindly ask that you confirm the claim and let me know the next steps for repair or replacement under the terms of the warranty. I can provide the original receipt on request.',
          '',
          'Thank you,',
        ];
  return lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n').replace(/\n{3,}/g, '\n\n');
}

/** "AI-generated draft, not legal advice." in the given language. */
export function disclaimer(lang: Lang = getLang()): string {
  return lang === 'he' ? 'טיוטה שנוצרה על ידי AI, ואינה ייעוץ משפטי.' : 'AI-generated draft, not legal advice.';
}
