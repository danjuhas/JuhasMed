import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { buildDefaultCategories, createDemoSeedData } from '../data/demoSeed';
import type {
  Category,
  InventoryBatch,
  InventoryItem,
  NewItemInput,
  SemanticColor,
  SupportedLanguage,
} from '../types';
import { generateUuid } from '../utils/uuid';

const STORAGE_KEYS = {
  categories: 'juhasmed.categories',
  items: 'juhasmed.items',
  batches: 'juhasmed.batches',
};

function readLocal<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
}

export function useInventory(language: SupportedLanguage = 'pt') {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>('demo-clinic-user');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setUserId(user.id);
          const [catRes, itemRes, batchRes] = await Promise.all([
            supabase.from('categories').select('*').order('name'),
            supabase.from('inventory_items').select('*').order('name'),
            supabase.from('inventory_batches').select('*').order('expiration_date'),
          ]);

          setCategories((catRes.data as Category[]) ?? []);
          setItems((itemRes.data as InventoryItem[]) ?? []);
          setBatches((batchRes.data as InventoryBatch[]) ?? []);
          return;
        }
      }

      // Local demo mode fallback when Supabase is not configured or no active session
      const storedCats = readLocal<Category[]>(STORAGE_KEYS.categories);
      const storedItems = readLocal<InventoryItem[]>(STORAGE_KEYS.items);
      const storedBatches = readLocal<InventoryBatch[]>(STORAGE_KEYS.batches);

      if (storedCats && storedItems && storedBatches) {
        setCategories(storedCats);
        setItems(storedItems);
        setBatches(storedBatches);
      } else {
        const seed = createDemoSeedData(language);
        writeLocal(STORAGE_KEYS.categories, seed.categories);
        writeLocal(STORAGE_KEYS.items, seed.items);
        writeLocal(STORAGE_KEYS.batches, seed.batches);
        if (!readLocal('juhasmed.movements')) {
          writeLocal('juhasmed.movements', seed.movements);
        }
        setCategories(seed.categories);
        setItems(seed.items);
        setBatches(seed.batches);
      }
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const addCategory = useCallback(
    async (name: string, color: SemanticColor = 'sky', icon = 'package') => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      const newCategory: Category = {
        id: generateUuid(),
        user_id: userId,
        name: trimmed,
        color,
        icon,
        created_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { data, error } = await supabase
          .from('categories')
          .insert({
            user_id: userId,
            name: trimmed,
            color,
            icon,
          })
          .select()
          .single();
        if (error) throw error;
        const created = data as Category;
        setCategories((prev) => [...prev, created]);
        return created;
      }

      setCategories((prev) => {
        const next = [...prev, newCategory];
        writeLocal(STORAGE_KEYS.categories, next);
        return next;
      });
      return newCategory;
    },
    [userId]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { error } = await supabase.from('categories').delete().eq('id', categoryId);
        if (error) throw error;
      }
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== categoryId);
        writeLocal(STORAGE_KEYS.categories, next);
        return next;
      });
    },
    [userId]
  );

  const seedDefaultCategories = useCallback(
    async (targetLanguage: SupportedLanguage) => {
      const defaults = buildDefaultCategories(userId, targetLanguage);
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const rows = defaults.map(({ name, color, icon }) => ({
          user_id: userId,
          name,
          color,
          icon,
        }));
        await supabase.from('categories').upsert(rows, { onConflict: 'user_id,name' });
        await loadData();
        return;
      }
      setCategories(defaults);
      writeLocal(STORAGE_KEYS.categories, defaults);
    },
    [loadData, userId]
  );

  const addItem = useCallback(
    async (input: NewItemInput) => {
      const now = new Date().toISOString();
      const itemId = generateUuid();
      const newItem: InventoryItem = {
        id: itemId,
        user_id: userId,
        category_id: input.category_id,
        sku: input.sku.trim().toUpperCase(),
        name: input.name.trim(),
        unit: input.unit,
        min_stock: Math.max(0, input.min_stock),
        current_stock: Math.max(0, input.current_stock),
        unit_cost: Math.max(0, input.unit_cost),
        storage_location: input.storage_location.trim(),
        supplier: input.supplier.trim(),
        is_active: true,
        created_at: now,
      };

      const initialBatch: InventoryBatch | null =
        input.initial_lot_number && input.initial_expiration_date && input.current_stock > 0
          ? {
              id: generateUuid(),
              user_id: userId,
              item_id: itemId,
              lot_number: input.initial_lot_number.trim().toUpperCase(),
              expiration_date: input.initial_expiration_date,
              quantity: input.current_stock,
              created_at: now,
            }
          : null;

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { data, error } = await supabase
          .from('inventory_items')
          .insert({
            user_id: userId,
            category_id: newItem.category_id,
            sku: newItem.sku,
            name: newItem.name,
            unit: newItem.unit,
            min_stock: newItem.min_stock,
            current_stock: newItem.current_stock,
            unit_cost: newItem.unit_cost,
            storage_location: newItem.storage_location,
            supplier: newItem.supplier,
            is_active: true,
          })
          .select()
          .single();
        if (error) throw error;
        const createdItem = data as InventoryItem;

        if (initialBatch) {
          await supabase.from('inventory_batches').insert({
            user_id: userId,
            item_id: createdItem.id,
            lot_number: initialBatch.lot_number,
            expiration_date: initialBatch.expiration_date,
            quantity: initialBatch.quantity,
          });
        }
        await loadData();
        return createdItem;
      }

      setItems((prev) => {
        const next = [newItem, ...prev];
        writeLocal(STORAGE_KEYS.items, next);
        return next;
      });
      if (initialBatch) {
        setBatches((prev) => {
          const next = [...prev, initialBatch];
          writeLocal(STORAGE_KEYS.batches, next);
          return next;
        });
      }
      return newItem;
    },
    [loadData, userId]
  );

  const syncLocalState = useCallback(
    (nextItems: InventoryItem[], nextBatches: InventoryBatch[]) => {
      setItems(nextItems);
      setBatches(nextBatches);
      writeLocal(STORAGE_KEYS.items, nextItems);
      writeLocal(STORAGE_KEYS.batches, nextBatches);
    },
    []
  );

  return {
    userId,
    categories,
    items,
    batches,
    loading,
    refreshInventory: loadData,
    addCategory,
    deleteCategory,
    seedDefaultCategories,
    addItem,
    syncLocalState,
  };
}
