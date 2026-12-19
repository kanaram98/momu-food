/** The web test preview has no background service: these do nothing there (see background.ts). */
export const LOCATION_TASK = 'momu-rider-location';
export async function setUpOfferChannel() {}
export async function backgroundAllowed() {
  return true;
}
export async function askBackgroundLocation() {
  return true;
}
export function useBackgroundLocation(_sharing: boolean, _onOrder: boolean) {}
