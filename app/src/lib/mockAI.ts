import { daysLeft, formatDate, WarrantyItem } from './warranty';

// PROTOTYPE ONLY: this is a keyword-based stand-in for the real warranty AI.
// No network calls and no API keys. Replace `evaluateClaim` with a backend call later.

export type Verdict = 'covered' | 'unclear' | 'not_covered';

export type ClaimResult = {
  verdict: Verdict;
  title: string;
  explanation: string;
  letter?: string;
};

const EXCLUDED = ['dropped', 'drop ', 'fell', 'water', 'spill', 'spilled', 'cracked', 'smashed', 'flood', 'stolen', 'lost', 'cosmetic', 'scratch'];
const DEFECTS = [
  'battery', 'motor', 'noise', 'clicking', 'buzz', 'overheat', 'wont turn on', "won't turn on", 'not turning on', 'dead',
  'stopped working', 'stops', 'no power', 'screen flicker', 'flicker', 'leak', 'broken', 'defect', 'not charging', 'dies', 'fails', 'malfunction',
];

export function evaluateClaim(item: WarrantyItem, description: string): ClaimResult {
  const text = description.toLowerCase();
  const left = daysLeft(item);

  if (left < 0) {
    return {
      verdict: 'not_covered',
      title: 'Likely not covered',
      explanation: `The warranty for ${item.name} ended on ${formatDate(item.endDate)}, so a standard manufacturer claim is probably no longer possible. Consumer-protection rules or a store policy may still apply, so it is worth checking.`,
    };
  }

  if (EXCLUDED.some((w) => text.includes(w))) {
    return {
      verdict: 'not_covered',
      title: 'Likely not covered',
      explanation:
        'Damage from drops, liquids, loss or cosmetic wear is usually excluded from a manufacturer warranty, which covers defects in materials and workmanship. Check the exact terms with the manufacturer.',
    };
  }

  if (DEFECTS.some((w) => text.includes(w))) {
    return {
      verdict: 'covered',
      title: 'Likely covered',
      explanation: `What you describe sounds like a manufacturing or performance defect, and your warranty is still active (${left} day${left === 1 ? '' : 's'} left, ending ${formatDate(item.endDate)}). Defects like this are normally covered. Send the claim soon, before the warranty ends.`,
      letter: buildClaimLetter(item, description.trim()),
    };
  }

  return {
    verdict: 'unclear',
    title: 'Not enough detail',
    explanation:
      'I could not tell from this description whether the problem is a defect. Try adding what happens, when it started, and whether the item was dropped or exposed to liquid.',
  };
}

export function buildClaimLetter(item: WarrantyItem, problem: string): string {
  const recipient = `${item.brand} Customer Service` + (item.store ? ` / ${item.store}` : '');
  const lines = [
    `To: ${recipient}`,
    '',
    `Subject: Warranty claim - ${item.name}${item.model ? ` (Model ${item.model})` : ''}`,
    '',
    'Hello,',
    '',
    `I am writing to submit a warranty claim for the product below, which is still under warranty.`,
    '',
    `Product: ${item.name}`,
    item.model ? `Model: ${item.model}` : '',
    item.serial ? `Serial number: ${item.serial}` : '',
    item.store ? `Purchased from: ${item.store}` : '',
    `Date of purchase: ${formatDate(item.purchaseDate)}`,
    `Warranty ends: ${formatDate(item.endDate)}`,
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

export const DISCLAIMER = 'AI-generated draft, not legal advice.';
