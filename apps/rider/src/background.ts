import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { colors } from '@momu/tokens';
import { RIDER_RULES } from '@momu/shared';
import { api, hasToken, loadToken } from './api';
import { rupees } from './format';
import { testLocationOn } from './location';
import type { Work } from './types';

/**
 * Momu Rider keeps working with the screen off or the Zomato app in front (doc 03 R-LOC-01,
 * R-OFFER-01; phase R5). While the rider is Available or carries a Momu order, Android runs a
 * small "Momu Rider is on" service (the notification can't be swiped away while it runs).
 * Each time the phone gives a new place, and the app is not on screen:
 *   - the place goes to Momu (every 45 s while Available, every 7 s on an order);
 *   - Momu is asked for a new offer; one rings with Momu's own sound and opens the app on tap.
 * No paid push service is needed. Busy or Offline with no order: the service stops.
 */
export const LOCATION_TASK = 'momu-rider-location';
const OFFER_CHANNEL = 'momu-offers';
/** How often the phone wakes the task: offers last 30 s, so often enough to catch one. */
const WAKE_EVERY_SEC_AVAILABLE = 10;

let sendEverySec: number = RIDER_RULES.locationEverySecAvailable;
let lastSentAt = 0;
let lastOfferId: string | null = null;

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  LOCATION_TASK,
  async ({ data, error }) => {
    const pos = data?.locations?.at(-1);
    // While the app is open it sends its place and shows offers itself (presence.ts).
    if (error || !pos || AppState.currentState === 'active') return;
    // After Android restarts the app in the background, the login must be read again.
    if (!hasToken() && !(await loadToken())) return;

    const now = Date.now();
    if (!testLocationOn() && now - lastSentAt >= sendEverySec * 1000 - 2000) {
      lastSentAt = now;
      const accuracyM = pos.coords.accuracy == null ? undefined : Math.round(pos.coords.accuracy);
      await api('/rider/location', {
        method: 'POST',
        body: { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM },
      }).catch(() => undefined);
    }

    const work = await api<Work>('/rider/work').catch(() => null);
    const offer = work?.offer;
    if (!offer || offer.id === lastOfferId) return;
    lastOfferId = offer.id;
    const cash =
      offer.cashToCollectPaise > 0 ? ` · Collect ${rupees(offer.cashToCollectPaise)}` : '';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `New Momu order · ${rupees(offer.pay.totalPaise)}`,
        body: `${offer.shop.name} → ${offer.drop.area ?? 'drop point'}${cash}. Open to accept in ${offer.secondsLeft} s`,
        sound: 'offer.wav',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { offerId: offer.id },
      },
      trigger: Platform.OS === 'android' ? { channelId: OFFER_CHANNEL } : null,
    }).catch(() => undefined);
  },
);

/** The Android sound channel for offers: Momu's own chime, loud, shown on the lock screen. */
export async function setUpOfferChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(OFFER_CHANNEL, {
    name: 'New order offers',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'offer.wav',
    vibrationPattern: [0, 500, 300, 500],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    lightColor: colors.brand,
  }).catch(() => undefined);
}

/** True when the rider chose "Allow all the time" for location. */
export async function backgroundAllowed() {
  const p = await Location.getBackgroundPermissionsAsync().catch(() => null);
  return p?.status === 'granted';
}

/** Setup: first "While using the app", then "Allow all the time" (Android asks in two steps). */
export async function askBackgroundLocation() {
  const fg = await Location.requestForegroundPermissionsAsync().catch(() => null);
  if (fg?.status !== 'granted') return false;
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);
  return bg?.status === 'granted';
}

/** Runs the background service while Available or on an order; stops it otherwise. */
export function useBackgroundLocation(sharing: boolean, onOrder: boolean) {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(
        () => false,
      );
      if (!sharing || !(await backgroundAllowed())) {
        if (running) await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
        return;
      }
      if (cancelled) return;
      sendEverySec = onOrder
        ? RIDER_RULES.locationEverySecOnOrder
        : RIDER_RULES.locationEverySecAvailable;
      // Starting again with new settings replaces the running one.
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: onOrder ? Location.Accuracy.High : Location.Accuracy.Balanced,
        timeInterval:
          (onOrder ? RIDER_RULES.locationEverySecOnOrder : WAKE_EVERY_SEC_AVAILABLE) * 1000,
        distanceInterval: 0,
        pausesUpdatesAutomatically: false,
        foregroundService: {
          notificationTitle: onOrder
            ? 'Momu Rider: on a Momu order'
            : 'Momu Rider is on: Available',
          notificationBody:
            'Sharing your location with Momu for orders. Go Offline in the app to stop.',
          notificationColor: colors.brand,
        },
      }).catch(() => undefined);
    })();
    return () => {
      cancelled = true;
    };
  }, [sharing, onOrder]);
}
