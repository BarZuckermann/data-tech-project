import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { today, toISO, WarrantyItem } from '../lib/warranty';
import { cancelReminders, scheduleReminders } from '../lib/notifications';
import { api, ApiError } from '../lib/api';
import { useAuth } from './auth';
import { t } from '../i18n';

const TERMS_KEY = 'coveredai.terms.v1';

const Ctx = createContext<Store | null>(null);

type Store = {
  /** Today (YYYY-MM-DD). Changes when the app is opened again on a new day, so every screen re-renders. */
  day: string;
  loaded: boolean;
  accepted: boolean;
  items: WarrantyItem[];
  /** Last server error, shown on the home screen. */
  error: string | null;
  acceptTerms: () => Promise<void>;
  reload: () => Promise<void>;
  addItem: (item: Omit<WarrantyItem, 'id' | 'archived'>) => Promise<WarrantyItem>;
  updateItem: (id: string, patch: Partial<WarrantyItem>) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  getItem: (id: string | undefined) => WarrantyItem | undefined;
};

function errorText(e: unknown): string {
  if (e instanceof ApiError && e.status === 0) return t('db.error');
  const m = (e as { message?: string } | null)?.message;
  return m ? t('db.errorWith', { message: m }) : t('db.error');
}

/** Items are kept by the backend (backend/src/items.ts), in the Neon branch of this environment. */
export function ItemsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [termsLoaded, setTermsLoaded] = useState(false);
  // Whose items are loaded. Compared with the current user, so a sign-in or sign-out never shows
  // the wrong state for a moment (that remounted the navigator and lost the current screen).
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [items, setItems] = useState<WarrantyItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState(() => toISO(today()));

  // An app or browser tab left open since yesterday: refresh the date when the user returns to it.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDay(toISO(today()));
    });
    return () => sub?.remove();
  }, []);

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
      setLoadedFor(null);
      return;
    }
    try {
      // A new account gets the sample items from the backend on its first load.
      setItems(await api<WarrantyItem[]>('/api/items'));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoadedFor(user.id);
    }
  }, [user]);

  useEffect(() => {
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
    try {
      const item = await api<WarrantyItem>('/api/items', { method: 'POST', body: data });
      setItems((prev) => [item, ...prev]);
      void scheduleReminders(item);
      return item;
    } catch (e) {
      setError(errorText(e));
      throw e;
    }
  }, []);

  const updateItem: Store['updateItem'] = useCallback(async (id, patch) => {
    try {
      const updated = await api<WarrantyItem>(`/api/items/${id}`, { method: 'PATCH', body: patch });
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      if (updated.archived) void cancelReminders(id);
      else void scheduleReminders(updated);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  const removeItem: Store['removeItem'] = useCallback(async (id) => {
    try {
      await api(`/api/items/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      void cancelReminders(id);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  const getItem = useCallback((id: string | undefined) => items.find((i) => i.id === id), [items]);

  const loaded = termsLoaded && (!user || loadedFor === user.id);
  const value = useMemo(
    () => ({ day, loaded, accepted, items, error, acceptTerms, reload, addItem, updateItem, removeItem, getItem }),
    [day, loaded, accepted, items, error, acceptTerms, reload, addItem, updateItem, removeItem, getItem],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useItems(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useItems must be used inside ItemsProvider');
  return ctx;
}
