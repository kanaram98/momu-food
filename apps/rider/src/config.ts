/**
 * Settings baked in when the app is built (Expo reads EXPO_PUBLIC_* values at build time).
 *   EXPO_PUBLIC_API_URL        where the Momu API is (default: your PC)
 *   EXPO_PUBLIC_TEST_MODE=1    test build: shows the fake test numbers, never dials real calls
 *   EXPO_PUBLIC_MOMU_HELPLINE  Momu's helpline number, once the owner decides it
 *   EXPO_PUBLIC_MAP_TILES      map picture server (default: the free OpenStreetMap one, as in the student app)
 */
import Constants from 'expo-constants';

/** This app's own version (app.json), sent to Momu with every call to check for updates. */
export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const TEST_MODE = process.env.EXPO_PUBLIC_TEST_MODE === '1';
export const MOMU_HELPLINE = process.env.EXPO_PUBLIC_MOMU_HELPLINE ?? '';

/** Fake place used only in test mode when the browser has no location (near Amity Gate 2). */
export const TEST_LOCATION = { lat: 27.1772, lng: 75.9562 };

/** Free OpenStreetMap map pictures (fine for the pilot; a paid tile server may be needed at full size). */
export const MAP_TILES = process.env.EXPO_PUBLIC_MAP_TILES ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/** Where the map opens when there is nothing to show yet: between Achrol and the universities. */
export const MAP_HOME = { lat: 27.1886, lng: 75.9645 };
