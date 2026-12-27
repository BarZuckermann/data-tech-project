import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildClaimLetter, evaluateClaim, faultHistory, signLetter, type Lang, type Verdict } from '../src/assistant.js';
import type { Item } from '../src/items.js';

// The assistant's own rules: the keyword answers used when Gemini is not available, and the claim
// letter. No database, server or key is needed. Run with `npm test`.

const TODAY = '2026-11-14';
const LANGS: Lang[] = ['en', 'he'];
const HEBREW = /[\u0590-\u05ff]/;

const item = {
  name: 'Fridge X',
  brand: 'Acme',
  model: 'F-100',
  serial: 'SN123',
  store: 'City Store',
  purchaseDate: '2024-12-02',
  endDate: '2026-12-02',
  warrantyMonths: 24,
} as Item;

const MESSAGES: Record<Verdict, string[]> = {
  covered: [
    // English
    "Won't turn on", 'It won’t turn on', 'does not work', 'Unusual noise', 'screen is black', 'it smells like burning',
    'it keeps freezing', 'not cooling', 'wifi does not connect', 'no sound', 'battery drains fast',
    // Hebrew
    'לא נדלק', 'רעש חריג', 'מסך שחור', 'ריח שרוף', 'נתקע כל הזמן', 'לא מקרר', 'לא מתחבר לאינטרנט', 'אין קול', 'הודעת שגיאה',
    // Words that look like damage but are not
    'It was never dropped but the motor is dead', "It didn't fall, it's just dead", 'The washing machine leaks water', "It doesn't heat water",
    'לא נפל, פשוט לא נדלק', 'לא נפלה ולא נרטבה, אבל לא עובדת', 'המכונה דולפת מים', 'לא מחממת מים', 'הסוללה מאבדת טעינה',
  ],
  not_covered: [
    // English
    'Dropped', 'Water got inside', 'Cracked screen', 'my dog chewed it', 'I lost it', 'water leaked into it',
    // Hebrew
    'נפל', 'נכנסו מים', 'המסך נסדק', 'קפה נשפך', 'הכלב לעס', 'איבדתי אותו', 'מים דולפים לתוך המכשיר',
    // A fault together with damage
    "fell in the pool and won't turn on", 'It’s not working, I dropped it', 'נפל ולא נדלק',
  ],
  unclear: ['hello', 'my freezer', 'I like my sweater', 'שלום', 'מה שלומך'],
};

for (const [verdict, messages] of Object.entries(MESSAGES)) {
  describe(`messages that are "${verdict}"`, () => {
    for (const message of messages) {
      it(message, () => {
        for (const lang of LANGS) assert.equal(evaluateClaim(item, message, lang, TODAY).verdict, verdict, `app language: ${lang}`);
      });
    }
  });
}

describe('language', () => {
  it('answers in the language of the app, not of the message', () => {
    for (const message of ["Won't turn on", 'לא נדלק', 'Dropped', 'נפל', 'hello', 'שלום']) {
      for (const lang of LANGS) {
        const result = evaluateClaim(item, message, lang, TODAY);
        assert.equal(result.lang, lang);
        assert.equal(HEBREW.test(result.title), lang === 'he', message);
        assert.equal(HEBREW.test(result.explanation), lang === 'he', message);
      }
    }
  });
});

describe('warranty dates', () => {
  it('is covered on the last day, and not the day after', () => {
    assert.equal(evaluateClaim(item, 'לא נדלק', 'he', '2026-12-02').verdict, 'covered');
    const expired = evaluateClaim(item, 'לא נדלק', 'he', '2026-12-03');
    assert.equal(expired.verdict, 'not_covered');
    assert.equal(expired.letter, undefined);
  });

  it('says how many days are left', () => {
    assert.match(evaluateClaim(item, "won't turn on", 'en', TODAY).explanation, /18 days left/);
    assert.match(evaluateClaim(item, "won't turn on", 'en', '2026-12-01').explanation, /1 day left/);
    assert.match(evaluateClaim(item, 'לא נדלק', 'he', '2026-12-01').explanation, /נותר יום אחד/);
  });
});

describe('claim letter', () => {
  it('is written only when the problem is likely covered', () => {
    assert.ok(evaluateClaim(item, 'לא נדלק', 'he', TODAY).letter);
    assert.equal(evaluateClaim(item, 'נפל', 'he', TODAY).letter, undefined);
    assert.equal(evaluateClaim(item, 'שלום', 'he', TODAY).letter, undefined);
  });

  it("has the item's details and the user's own words", () => {
    for (const lang of LANGS) {
      const letter = buildClaimLetter(item, 'It clicks at night', lang);
      for (const detail of ['Fridge X', 'Acme', 'F-100', 'SN123', 'City Store', '24', 'It clicks at night']) assert.ok(letter.includes(detail), `${lang}: ${detail}`);
    }
  });

  it('leaves no empty lines or names for missing details', () => {
    const bare = { ...item, brand: '', model: '', serial: '', store: '' } as Item;
    for (const lang of LANGS) {
      const letter = buildClaimLetter(bare, 'It clicks', lang);
      assert.doesNotMatch(letter, /undefined|null|\n\n\n|: *\n(?!It clicks)/);
    }
  });

  it('is signed with the name, or with a placeholder when there is none', () => {
    assert.ok(signLetter('Thank you,', 'Dana', 'en').endsWith('\nDana'));
    assert.ok(signLetter('Thank you,', ' ', 'en').endsWith('\n[Your name]'));
    assert.ok(signLetter('בתודה,', undefined, 'he').endsWith('\n[השם שלך]'));
  });

  it('can mention an earlier fault', () => {
    const earlier = { number: 1, conversation: 1, text: 'לא מקרר', createdAt: '2026-08-10T09:00:00.000Z' };
    const history = faultHistory(earlier, 'he', 'Asia/Jerusalem');
    assert.match(history, /תקלה מספר 2/);
    assert.match(history, /10 באוגוסט 2026/);
    assert.ok(history.includes('לא מקרר'));
    assert.ok(buildClaimLetter(item, 'רעש', 'he', history).includes(history));
  });
});
