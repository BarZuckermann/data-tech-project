import { getLang, Lang } from '../i18n';

// The warranty assistant now runs on the backend (backend/src/assistant.ts).
// This file keeps the answer's shape and the small helpers the screen needs.

export type Verdict = 'covered' | 'unclear' | 'not_covered';

export type ClaimResult = {
  verdict: Verdict;
  title: string;
  explanation: string;
  letter?: string;
  /** Language of the answer and the letter. */
  lang: Lang;
};

const HEBREW = /[\u0590-\u05FF]/;

/** True when the text contains Hebrew letters. */
export function hasHebrew(text: string): boolean {
  return HEBREW.test(text);
}

/** "AI-generated draft, not legal advice." in the given language. */
export function disclaimer(lang: Lang = getLang()): string {
  return lang === 'he' ? 'טיוטה שנוצרה על ידי AI, ואינה ייעוץ משפטי.' : 'AI-generated draft, not legal advice.';
}
