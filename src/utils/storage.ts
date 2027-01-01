import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Small key/value store for the session.
 * Native uses SecureStore. Web and tests use localStorage or memory.
 */
const memory = new Map<string, string>();

function shouldUseMemory(): boolean {
  if (Platform.OS === 'web') return true;
  if (typeof process === 'undefined') return false;
  return process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
}

export async function getStoredItem(key: string): Promise<string | null> {
  if (shouldUseMemory()) {
    if (Platform.OS === 'web') {
      try {
        return globalThis.localStorage?.getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    }
    return memory.get(key) ?? null;
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export async function setStoredItem(key: string, value: string): Promise<void> {
  memory.set(key, value);
  if (shouldUseMemory()) {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.setItem(key, value);
      } catch {
        // Private mode can block localStorage. The memory copy is still valid.
      }
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Keep the memory copy when secure storage is not available.
  }
}

export async function removeStoredItem(key: string): Promise<void> {
  memory.delete(key);
  if (shouldUseMemory()) {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.removeItem(key);
      } catch {
        // Ignore blocked storage.
      }
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Nothing else to do.
  }
}
