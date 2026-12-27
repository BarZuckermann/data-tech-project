import { getLang, Lang } from '../i18n';

// The warranty assistant now runs on the backend (backend/src/assistant.ts).
// This file keeps the answer's shape and the small helpers the screen needs.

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

const HEBREW = /[\u0590-\u05FF]/;

/** True when the text contains Hebrew letters. */
export function hasHebrew(text: string): boolean {
  return HEBREW.test(text);
}

/** "AI-generated draft, not legal advice." in the given language. */
export function disclaimer(lang: Lang = getLang()): string {
  return lang === 'he' ? 'טיוטה שנוצרה על ידי AI, ואינה ייעוץ משפטי.' : 'AI-generated draft, not legal advice.';
}
