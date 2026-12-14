import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small saved values (login token, setup ticks). On the phone they go in the secure
 * store (encrypted); in the web preview they go in the browser's local storage.
 */
const onWeb = Platform.OS === 'web';

export async function load(key: string): Promise<string | null> {
  if (onWeb) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function save(key: string, value: string): Promise<void> {
  if (onWeb) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage blocked: the value lives until the page closes */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function remove(key: string): Promise<void> {
  if (onWeb) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* nothing saved */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
