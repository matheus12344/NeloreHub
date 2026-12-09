import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

const CHUNK_SIZE = 1900;
const memoryStore = new Map<string, string>();

async function getChunkedSecureItem(key: string): Promise<string | null> {
  try {
    const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
    if (!countStr) {
      return await SecureStore.getItemAsync(key);
    }
    const count = Number(countStr);
    if (!Number.isInteger(count) || count <= 0) return null;

    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  } catch {
    return null;
  }
}

async function setChunkedSecureItem(key: string, value: string): Promise<void> {
  try {
    await removeChunkedSecureItem(key);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < totalChunks; i += 1) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}__chunk_${i}`, slice);
    }
    await SecureStore.setItemAsync(`${key}__chunks`, String(totalChunks));
  } catch {
    memoryStore.set(key, value);
  }
}

async function removeChunkedSecureItem(key: string): Promise<void> {
  try {
    const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
    if (countStr) {
      const count = Number(countStr);
      for (let i = 0; i < count; i += 1) {
        await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
      }
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    memoryStore.delete(key);
  }
}

const secureAuthStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
      return memoryStore.get(key) ?? null;
    }
    return getChunkedSecureItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, value);
        return;
      }
      memoryStore.set(key, value);
      return;
    }
    await setChunkedSecureItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
        return;
      }
      memoryStore.delete(key);
      return;
    }
    await removeChunkedSecureItem(key);
  },
};

function resolveSupabaseUrl(): string {
  const raw = (process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ahffszodoxouupmljatx.supabase.co').trim();
  if (!raw.startsWith('https://')) {
    throw new Error('EXPO_PUBLIC_SUPABASE_URL deve utilizar HTTPS.');
  }
  return raw;
}

const supabaseUrl = resolveSupabaseUrl();
const supabaseAnonKey = (
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_bnlbcxZQXOQ-YHt79LsgTg_JS5MUroH'
).trim();

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: secureAuthStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});
