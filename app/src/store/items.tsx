import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { seedItems } from '../data/seed';
import { WarrantyItem } from '../lib/warranty';
import { cancelReminders, scheduleReminders } from '../lib/notifications';

const ITEMS_KEY = 'coveredai.items.v1';
const TERMS_KEY = 'coveredai.terms.v1';

type Store = {
  loaded: boolean;
  accepted: boolean;
  items: WarrantyItem[];
  acceptTerms: () => Promise<void>;
  addItem: (item: Omit<WarrantyItem, 'id' | 'archived'>) => Promise<WarrantyItem>;
  updateItem: (id: string, patch: Partial<WarrantyItem>) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  getItem: (id: string | undefined) => WarrantyItem | undefined;
};

const Ctx = createContext<Store | null>(null);

export function ItemsProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [items, setItems] = useState<WarrantyItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [rawItems, rawTerms] = await Promise.all([AsyncStorage.getItem(ITEMS_KEY), AsyncStorage.getItem(TERMS_KEY)]);
        setItems(rawItems ? (JSON.parse(rawItems) as WarrantyItem[]) : seedItems);
        setAccepted(rawTerms === 'yes');
      } catch {
        setItems(seedItems);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const persist = useCallback(async (next: WarrantyItem[]) => {
    setItems(next);
    try {
      await AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(next));
    } catch {
      // Keep working in memory if storage fails.
    }
  }, []);

  const acceptTerms = useCallback(async () => {
    setAccepted(true);
    try {
      await AsyncStorage.setItem(TERMS_KEY, 'yes');
    } catch {
      // ignore
    }
  }, []);

  const addItem: Store['addItem'] = useCallback(
    async (data) => {
      const item: WarrantyItem = { ...data, id: `item-${Date.now()}`, archived: false };
      await persist([item, ...items]);
      void scheduleReminders(item);
      return item;
    },
    [items, persist],
  );

  const updateItem: Store['updateItem'] = useCallback(
    async (id, patch) => {
      const next = items.map((i) => (i.id === id ? { ...i, ...patch } : i));
      await persist(next);
      const updated = next.find((i) => i.id === id);
      if (!updated) return;
      if (updated.archived) void cancelReminders(id);
      else void scheduleReminders(updated);
    },
    [items, persist],
  );

  const removeItem: Store['removeItem'] = useCallback(
    async (id) => {
      await persist(items.filter((i) => i.id !== id));
      void cancelReminders(id);
    },
    [items, persist],
  );

  const getItem = useCallback((id: string | undefined) => items.find((i) => i.id === id), [items]);

  const value = useMemo(
    () => ({ loaded, accepted, items, acceptTerms, addItem, updateItem, removeItem, getItem }),
    [loaded, accepted, items, acceptTerms, addItem, updateItem, removeItem, getItem],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useItems(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useItems must be used inside ItemsProvider');
  return ctx;
}
