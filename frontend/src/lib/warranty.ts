import { getLang, Lang, t } from '../i18n';

export type WarrantyItem = {
  id: string;
  name: string;
  brand: string;
  model?: string;
  serial?: string;
  store?: string;
  /** Price paid, in shekels. */
  price?: number | null;
  purchaseDate: string; // YYYY-MM-DD
  warrantyMonths: number;
  endDate: string; // YYYY-MM-DD
  archived: boolean;
  receiptUri?: string;
  receiptMime?: string;
};

export type WarrantyStatus = 'active' | 'soon' | 'urgent' | 'expired' | 'archived';

/** Today's date on this device (midnight, local time). Read it on every use, never store it. */
export function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseISO(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Reject overflow such as 2024-02-31.
  if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    return null;
  }
  return d;
}

export function toISO(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  if (!d) return iso;
  const day = d.getDate();
  const result = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return toISO(result);
}

const MS_PER_DAY = 86_400_000;

export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / MS_PER_DAY);
}

export function daysLeft(item: Pick<WarrantyItem, 'endDate'>): number {
  const end = parseISO(item.endDate);
  return end ? daysBetween(today(), end) : 0;
}

export function statusOf(item: WarrantyItem): WarrantyStatus {
  if (item.archived) return 'archived';
  const left = daysLeft(item);
  if (left < 0) return 'expired';
  if (left <= 7) return 'urgent';
  if (left <= 30) return 'soon';
  return 'active';
}

export function statusLabel(item: WarrantyItem): string {
  const status = statusOf(item);
  const left = daysLeft(item);
  switch (status) {
    case 'archived':
      return t('status.archived');
    case 'expired':
      return t('status.expired');
    case 'active':
      return t('status.active');
    default:
      return daysLeftLabel(left);
  }
}

/** "Warranty ends today", "1 day left" or "18 days left". For warranties that have not ended. */
export function daysLeftLabel(left: number): string {
  if (left === 0) return t('status.endsToday');
  return left === 1 ? t('status.dayLeft') : t('status.daysLeft', { count: left });
}

/** Fraction of the warranty period already used (0..1), for the progress bar. */
export function elapsedFraction(item: WarrantyItem): number {
  const start = parseISO(item.purchaseDate);
  const end = parseISO(item.endDate);
  if (!start || !end) return 0;
  const total = daysBetween(start, end);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, daysBetween(start, today()) / total));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

export function formatDate(iso: string, lang: Lang = getLang()): string {
  const d = parseISO(iso);
  if (!d) return iso;
  if (lang === 'he') return `${d.getDate()} ב${MONTHS_HE[d.getMonth()]} ${d.getFullYear()}`;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** Items whose warranty ends within the next 30 days (not yet expired, not archived). */
export function expiringSoon(items: WarrantyItem[]): WarrantyItem[] {
  return items
    .filter((i) => !i.archived && daysLeft(i) >= 0 && daysLeft(i) <= 30)
    .sort((a, b) => daysLeft(a) - daysLeft(b));
}
