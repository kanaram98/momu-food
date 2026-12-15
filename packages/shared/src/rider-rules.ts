/**
 * The rider rules with numbers, in one place, so the API and the rider app always agree.
 * Taken from doc 03 (Rider App) and doc 05 section 9 (settings). Later these move to the
 * settings table so the admin can change them; [Proposal] values wait for the owner.
 */
export const RIDER_RULES = {
  /** rider_offer_timeout_sec [Approved]: each rider gets 30 seconds to answer an offer. */
  offerSeconds: 30,
  /** dispatch_radius_m [Proposal]: only riders within 3 km (straight line) of the shop get the offer. */
  dispatchRadiusM: 3000,
  /**
   * A rider who skipped or missed an order can be offered the same order again after
   * 2 minutes, so an order never gets stuck when few riders are around [Proposal].
   */
  reofferAfterMin: 2,
  /** A rider whose last location is older than this gets no offers (the app sends it every 45 s). */
  freshLocationMin: 3,
  /** delivery_gps_radius_m [Approved]: "Arrived" and "Delivered" need the rider within 200 m. */
  gpsRadiusM: 200,
  /** delivery_otp_max_tries [Proposal]: wrong delivery codes allowed before "Call Momu". */
  otpMaxTries: 5,
  /** unreachable_wait_sec [Approved]: wait 10 minutes before an order can be marked Undelivered. */
  unreachableWaitSec: 600,
  /** Doc 03 R-ORD-06: the rider must call the student at least twice before Undelivered. */
  callsBeforeUndelivered: 2,
  /** heading_expiry_min [Proposal]: "Heading to" clears itself after 60 minutes. */
  headingExpiryMin: 60,
  /** location_interval_available_sec · on_order_sec [Proposal]. */
  locationEverySecAvailable: 45,
  locationEverySecOnOrder: 7,
  /** One order at a time for now; a second order on the same trip comes in Phase R5. */
  maxOrdersAtOnce: 1,
  /** no_rider_fallback_sec [Approved]: after 5 minutes with no rider, the shop may deliver itself. */
  noRiderMin: 5,
  /** Doc 03 R-ORD-07: cancelling after accepting counts against the trust score [Proposal: 5 points]. */
  cancelTrustPenalty: 5,
} as const;

/**
 * Where the rider is in a delivery (doc 03 R-ORD-01). Each step is one big button; the next
 * unlocks only when the previous one is done:
 *   to_shop -> at_shop (wait, then pick up once the shop marked Ready) -> to_student -> at_student
 */
export type RiderStep = 'to_shop' | 'at_shop' | 'to_student' | 'at_student';

export function riderStep(o: {
  status: 'accepted' | 'ready' | 'picked_up';
  riderAtShopAt: Date | string | null;
  arrivedAt: Date | string | null;
}): RiderStep {
  if (o.status === 'picked_up') return o.arrivedAt ? 'at_student' : 'to_student';
  return o.riderAtShopAt ? 'at_shop' : 'to_shop';
}
