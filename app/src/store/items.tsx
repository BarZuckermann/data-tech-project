import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { seedItems } from '../data/seed';
import { WarrantyItem } from '../lib/warranty';
import { cancelReminders, scheduleReminders } from '../lib/notifications';
import { neon } from '../lib/neon';
import { useAuth } from './auth';
import { t } from '../i18n';

const TERMS_KEY = 'coveredai.terms.v1';
const SEEDED_KEY = 'coveredai.seeded.v1.'; // + user id
const TABLE = 'warranty_items';

const Ctx = createContext<Store | null>(null);

type Store = {
  loaded: boolean;
  accepted: boolean;
  items: WarrantyItem[];
  /** Last database error, shown on the home screen. */
  error: string | null;
  acceptTerms: () => Promise<void>;
  reload: () => Promise<void>;
  addItem: (item: Omit<WarrantyItem, 'id' | 'archived'>) => Promise<WarrantyItem>;
  updateItem: (id: string, patch: Partial<WarrantyItem>) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  getItem: (id: string | undefined) => WarrantyItem | undefined;
};

// Row shape of public.warranty_items (see db/migrations/001_warranty_items.sql).
type Row = {
  id: string;
  name: string;
  brand: string;
  model: string | null;
  serial: string | null;
  store: string | null;
  purchase_date: string;
  warranty_months: number;
  end_date: string;
  archived: boolean;
  receipt_uri: string | null;
  receipt_mime: string | null;
};

const COLUMNS =
  'id,name,brand,model,serial,store,purchase_date,warranty_months,end_date,archived,receipt_uri,receipt_mime';

function fromRow(r: Row): WarrantyItem {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand,
    model: r.model ?? undefined,
    serial: r.serial ?? undefined,
    store: r.store ?? undefined,
    purchaseDate: r.purchase_date,
    warrantyMonths: r.warranty_months,
    endDate: r.end_date,
    archived: r.archived,
    receiptUri: r.receipt_uri ?? undefined,
    receiptMime: r.receipt_mime ?? undefined,
  };
}

function toRow(p: Partial<WarrantyItem>): Partial<Row> {
  const r: Partial<Row> = {};
  if (p.name !== undefined) r.name = p.name;
  if (p.brand !== undefined) r.brand = p.brand;
  if ('model' in p) r.model = p.model ?? null;
  if ('serial' in p) r.serial = p.serial ?? null;
  if ('store' in p) r.store = p.store ?? null;
  if (p.purchaseDate !== undefined) r.purchase_date = p.purchaseDate;
  if (p.warrantyMonths !== undefined) r.warranty_months = p.warrantyMonths;
  if (p.endDate !== undefined) r.end_date = p.endDate;
  if (p.archived !== undefined) r.archived = p.archived;
  if ('receiptUri' in p) r.receipt_uri = p.receiptUri ?? null;
  if ('receiptMime' in p) r.receipt_mime = p.receiptMime ?? null;
  return r;
}

function errorText(e: unknown): string {
  const m = (e as { message?: string } | null)?.message;
  return m ? t('db.errorWith', { message: m }) : t('db.error');
}

export function ItemsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [termsLoaded, setTermsLoaded] = useState(false);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [items, setItems] = useState<WarrantyItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Terms acceptance stays on the device.
  useEffect(() => {
    AsyncStorage.getItem(TERMS_KEY)
      .then((v) => setAccepted(v === 'yes'))
      .catch(() => {})
      .finally(() => setTermsLoaded(true));
  }, []);

  const reload = useCallback(async () => {
    if (!user) {
      setItems([]);
      setItemsLoaded(true);
      return;
    }
    try {
      const { data, error: err } = await neon.from(TABLE).select(COLUMNS).order('end_date', { ascending: true });
      if (err) throw err;
      let rows = (data ?? []) as Row[];

      // First sign-in on this device: give an empty vault the demo items so every screen has content.
      const seededKey = SEEDED_KEY + user.id;
      if (rows.length === 0 && (await AsyncStorage.getItem(seededKey).catch(() => null)) !== 'yes') {
        const seedRows = seedItems.map(({ id: _id, ...rest }) => toRow(rest));
        const { data: inserted, error: seedErr } = await neon.from(TABLE).insert(seedRows).select(COLUMNS);
        if (seedErr) throw seedErr;
        rows = (inserted ?? []) as Row[];
        await AsyncStorage.setItem(seededKey, 'yes').catch(() => {});
      }

      setItems(rows.map(fromRow));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setItemsLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    setItemsLoaded(false);
    void reload();
  }, [reload]);

  const acceptTerms = useCallback(async () => {
    setAccepted(true);
    try {
      await AsyncStorage.setItem(TERMS_KEY, 'yes');
    } catch {
      // ignore
    }
  }, []);

  const addItem: Store['addItem'] = useCallback(async (data) => {
    const { data: row, error: err } = await neon
      .from(TABLE)
      .insert(toRow({ ...data, archived: false }))
      .select(COLUMNS)
      .single();
    if (err || !row) {
      setError(errorText(err));
      throw err ?? new Error('Insert failed');
    }
    const item = fromRow(row as Row);
    setItems((prev) => [item, ...prev]);
    void scheduleReminders(item);
    return item;
  }, []);

  const updateItem: Store['updateItem'] = useCallback(async (id, patch) => {
    const { data: row, error: err } = await neon.from(TABLE).update(toRow(patch)).eq('id', id).select(COLUMNS).single();
    if (err || !row) {
      setError(errorText(err));
      return;
    }
    const updated = fromRow(row as Row);
    setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    if (updated.archived) void cancelReminders(id);
    else void scheduleReminders(updated);
  }, []);

  const removeItem: Store['removeItem'] = useCallback(async (id) => {
    const { error: err } = await neon.from(TABLE).delete().eq('id', id);
    if (err) {
      setError(errorText(err));
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
    void cancelReminders(id);
  }, []);

  const getItem = useCallback((id: string | undefined) => items.find((i) => i.id === id), [items]);

  const loaded = termsLoaded && itemsLoaded;
  const value = useMemo(
    () => ({ loaded, accepted, items, error, acceptTerms, reload, addItem, updateItem, removeItem, getItem }),
    [loaded, accepted, items, error, acceptTerms, reload, addItem, updateItem, removeItem, getItem],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useItems(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useItems must be used inside ItemsProvider');
  return ctx;
}
