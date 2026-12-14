/**
 * Settings baked in when the app is built (Expo reads EXPO_PUBLIC_* values at build time).
 *   EXPO_PUBLIC_API_URL        where the Momu API is (default: your PC)
 *   EXPO_PUBLIC_TEST_MODE=1    test build: shows the fake test numbers, never dials real calls
 *   EXPO_PUBLIC_MOMU_HELPLINE  Momu's helpline number, once the owner decides it
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const TEST_MODE = process.env.EXPO_PUBLIC_TEST_MODE === '1';
export const MOMU_HELPLINE = process.env.EXPO_PUBLIC_MOMU_HELPLINE ?? '';

/** Fake place used only in test mode when the browser has no location (near Amity Gate 2). */
export const TEST_LOCATION = { lat: 27.1772, lng: 75.9562 };
