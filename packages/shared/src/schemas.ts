import { z } from 'zod';
import { photoUploadSchema } from './complaints';
import { OPTION_LIMITS } from './menu-options';
import { STUDENT_CANCEL_REASONS, type StudentCancelReason } from './order-rules';
import { SEARCH_MIN_LETTERS } from './search';
import { EARNINGS_PERIODS } from './ledger';
import { HOURS_PATTERN } from './shop-hours';

/**
 * Input rules shared by the API (to check requests) and the apps (to check forms).
 * Limits come from doc 05; money is always in paise.
 */

/** Indian mobile number: accepts 9876543210, +919876543210 or 919876543210; gives +919876543210. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^(\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'))
  .transform((v) => `+91${v.slice(-10)}`);

export const loginAppSchema = z.enum(['student', 'partner', 'rider']);
export type LoginApp = z.infer<typeof loginAppSchema>;

/** A map point. Kept loose here; the API checks that it is inside the service area. */
export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const otpRequestSchema = z.object({
  phone: phoneSchema,
  app: loginAppSchema,
});
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  app: loginAppSchema,
  code: z.string().regex(/^\d{6}$/, 'The OTP has 6 digits'),
});
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

// ---------- Shop app: status, categories, items ----------

export const shopStatusSchema = z
  .object({
    isOpen: z.boolean().optional(),
    /** Busy mode: extra minutes on delivery time (0 = off) for the next busyForMin minutes. */
    busyExtraMin: z.union([z.literal(0), z.literal(10), z.literal(20), z.literal(30)]).optional(),
    busyForMin: z.number().int().min(15).max(240).optional(),
    /** Most open orders at one time; null = no limit. */
    maxOpenOrders: z.number().int().min(1).max(50).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Send at least one field')
  .refine((v) => !v.busyExtraMin || v.busyForMin, {
    message: 'Say for how long busy mode stays on',
    path: ['busyForMin'],
  });
export type ShopStatusInput = z.infer<typeof shopStatusSchema>;

const name = z.string().trim().min(2).max(80);

export const categoryCreateSchema = z.object({ name: z.string().trim().min(2).max(40) });
export const categoryUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(40).optional(),
    active: z.boolean().optional(),
    sort: z.number().int().min(0).max(999).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Send at least one field');

export const itemCreateSchema = z.object({
  categoryId: z.uuid(),
  name,
  description: z.string().trim().max(300).optional(),
  pricePaise: z.number().int().min(100).max(500000), // ₹1 to ₹5,000
  isVeg: z.boolean(),
  inStock: z.boolean().default(true),
});
export type ItemCreateInput = z.infer<typeof itemCreateSchema>;

export const itemUpdateSchema = itemCreateSchema
  .partial()
  .extend({ description: z.string().trim().max(300).nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Send at least one field');
export type ItemUpdateInput = z.infer<typeof itemUpdateSchema>;

export const stockSchema = z.object({ inStock: z.boolean() });

/** Item options, sent as the whole list each time (doc 02 P-MENU-02). Replaces the old list. */
export const itemOptionsSchema = z.object({
  groups: z
    .array(
      z
        .object({
          name: z.string().trim().min(2, 'Name each group, e.g. Size').max(40),
          minSelect: z.number().int().min(0).max(OPTION_LIMITS.choices),
          maxSelect: z.number().int().min(1).max(OPTION_LIMITS.choices),
          choices: z
            .array(
              z.object({
                name: z.string().trim().min(1, 'Name each choice').max(40),
                pricePaise: z.number().int().min(0).max(200_000), // extra ₹0 to ₹2,000
              }),
            )
            .min(1, 'Each group needs at least one choice')
            .max(OPTION_LIMITS.choices),
        })
        .refine((g) => g.minSelect <= g.maxSelect, { message: '"At least" can\'t be more than "up to"', path: ['minSelect'] })
        .refine((g) => g.maxSelect <= g.choices.length, { message: 'More choices allowed than there are', path: ['maxSelect'] }),
    )
    .max(OPTION_LIMITS.groups),
});
export type ItemOptionsInput = z.infer<typeof itemOptionsSchema>;

/** New order of the categories: every category id, top first (doc 02 P-MENU-01). */
export const categoryOrderSchema = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

/** Owner: opening hours and usual cooking time (doc 02 P-PROF-01). Empty hours = no fixed hours. */
const hhmm = z.string().regex(HOURS_PATTERN, 'Use a time like 08:00 or 22:30');
export const shopProfileSchema = z
  .object({
    openTime: hhmm.nullable().optional(),
    closeTime: hhmm.nullable().optional(),
    avgPrepMin: z.number().int().min(5).max(90).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Send at least one field')
  .refine((v) => (v.openTime === undefined) === (v.closeTime === undefined) && (v.openTime === null) === (v.closeTime === null), {
    message: 'Set both opening and closing time, or neither',
    path: ['closeTime'],
  });
export type ShopProfileInput = z.infer<typeof shopProfileSchema>;

/** Help: "Report a problem" with a short text (doc 02 P-HELP-01). */
export const problemReportSchema = z.object({ text: z.string().trim().min(5, 'Write a few words').max(500) });

// ---------- Shop app: orders ----------

export const acceptOrderSchema = z.object({ prepMin: z.number().int().min(5).max(90) });

/** Shop removes out-of-stock lines; the student is asked to approve (doc 02 P-ORD-06). */
export const removeItemsSchema = z.object({ itemIds: z.array(z.uuid()).min(1).max(30) });

/** Order history: search by order number and a date range (doc 02 P-ORD-11). */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-15');
export const orderHistoryQuerySchema = z.object({
  q: z.string().trim().max(20).optional(),
  from: day.optional(),
  to: day.optional(),
});
export type OrderHistoryQuery = z.infer<typeof orderHistoryQuerySchema>;

export const REJECT_REASONS = ['item_not_available', 'shop_closing', 'too_busy', 'other'] as const;
export const rejectOrderSchema = z
  .object({ reason: z.enum(REJECT_REASONS), note: z.string().trim().max(200).optional() })
  .refine((v) => v.reason !== 'other' || (v.note && v.note.length > 0), {
    message: 'Write the reason',
    path: ['note'],
  });
export type RejectOrderInput = z.infer<typeof rejectOrderSchema>;

/** Mark Ready with a camera photo of the sealed packet (doc 02 P-ORD-08) [Approved]. */
export const readyOrderSchema = z.object({ packingPhoto: photoUploadSchema });
export type ReadyOrderInput = z.infer<typeof readyOrderSchema>;

// ---------- Student app: placing an order ----------

/**
 * Cart lines: quantity 1-50 each (doc 01 S-CART-02). The same item with the same choices is
 * one line (use qty); with other choices (Half / Full) it is another line.
 */
const cartItemsSchema = z
  .array(
    z.object({
      menuItemId: z.uuid(),
      qty: z.number().int().min(1).max(50),
      /** Chosen option ids (doc 01 S-BRW-05). */
      options: z.array(z.uuid()).max(30).default([]),
    }),
  )
  .min(1, 'The cart is empty')
  .max(30)
  .refine(
    (list) => new Set(list.map((i) => `${i.menuItemId}:${[...i.options].sort().join('+')}`)).size === list.length,
    'Each item and choice once; use qty',
  );

/** The cart, checked against the live menu: the server gives back the bill (S-CART-02, 03). */
export const quoteSchema = z.object({
  shopId: z.uuid(),
  items: cartItemsSchema,
  /** The saved address it goes to (for the zone check and, later, the fee by distance). */
  addressId: z.uuid().optional(),
  /** Use Momu credit on this order (on unless the student switches it off, S-CART-05). */
  useCredit: z.boolean().default(true),
});
export type QuoteInput = z.infer<typeof quoteSchema>;
/** What an app sends (options may be left out). */
export type QuoteRequest = z.input<typeof quoteSchema>;

export const placeOrderSchema = z
  .object({
    shopId: z.uuid(),
    items: cartItemsSchema,
    paymentMethod: z.literal('cod'), // online payments come in Phase 5
    /** A new random id per checkout; tapping "Place order" twice sends the same one. */
    idempotencyKey: z.string().min(8).max(64),
    /** The student app sends a saved address; the server copies it onto the order. */
    addressId: z.uuid().optional(),
    /** Typed address, for scripts and tests without saved addresses. */
    drop: z
      .object({
        line: z.string().trim().min(5).max(200),
        landmark: z.string().trim().max(100).optional(),
        riderNote: z.string().trim().max(200).optional(),
        /** The map pin: the exact place to meet the rider (required, doc 01). */
        pin: latLngSchema,
      })
      .optional(),
    /** Cooking note for the shop (S-CART-04). */
    note: z.string().trim().max(200).optional(),
    /** The total the student saw. If the bill changed since, the order is refused (S-PAY-03). */
    expectedTotalPaise: z.number().int().min(0).optional(),
    /** Use Momu credit on this order (S-CART-05). */
    useCredit: z.boolean().default(true),
  })
  .refine((o) => (o.addressId === undefined) !== (o.drop === undefined), {
    message: 'Send one address: a saved one (addressId) or a typed one (drop)',
    path: ['addressId'],
  });
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
/** What an app sends (options may be left out). */
export type PlaceOrderRequest = z.input<typeof placeOrderSchema>;

/** Cancel. After the shop accepts, the student must choose a reason (doc 01 S-ORD-04). */
export const studentCancelSchema = z.object({
  reason: z.enum(Object.keys(STUDENT_CANCEL_REASONS) as [StudentCancelReason, ...StudentCancelReason[]]).optional(),
});
export type StudentCancelInput = z.infer<typeof studentCancelSchema>;

/** Answer to the shop's item change: keep the order without the item, or cancel it (S-ORD-05). */
export const itemChangeAnswerSchema = z.object({ approve: z.boolean() });

/** Delete account: a fresh OTP proves it is really the student (doc 01 S-AUTH-06). */
export const deleteAccountSchema = z.object({ code: z.string().regex(/^\d{6}$/, 'The OTP has 6 digits') });

/** A browser's push address for alerts (doc 01 S-APP-01). */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

// ---------- Student app: profile (doc 01 S-AUTH-03, 04) ----------

export const APP_LANGUAGES = ['en', 'hi'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/**
 * Version of the Terms and Privacy Policy a student accepts. When the owner publishes a new
 * version, change this and every student is asked to accept again.
 * "draft-1" = placeholder texts; the real ones are written before Phase 8 (doc 08).
 */
export const TERMS_VERSION = 'draft-1';

/** Name, optional second phone and language. Editing sends all three again. */
export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ' '))
    .pipe(z.string().min(2, 'Write your name (at least 2 letters)').max(60, 'The name can have at most 60 characters')),
  /** Empty box = no second phone. */
  secondPhone: z
    .union([z.literal(''), phoneSchema])
    .optional()
    .transform((v) => (v ? v : undefined)),
  language: z.enum(APP_LANGUAGES).default('en'),
});
export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileData = z.output<typeof profileSchema>;

/** First-time profile: the same, plus ticking "I accept the Terms and Privacy Policy". */
export const profileSetupSchema = profileSchema.extend({
  acceptTerms: z.literal(true, 'Please accept the Terms and Privacy Policy to continue'),
});
export type ProfileSetupData = z.output<typeof profileSetupSchema>;

// ---------- Student app: shop list (doc 01 S-BRW-01) ----------

/** ?lat=..&lng=.. = the pin of the address in use. Both or neither. */
const pinQueryFields = {
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
};
const bothOrNeither = (q: { lat?: number; lng?: number }) => (q.lat === undefined) === (q.lng === undefined);
const BOTH_OR_NEITHER = 'Send both lat and lng, or neither';

export const shopListQuerySchema = z.object(pinQueryFields).refine(bothOrNeither, BOTH_OR_NEITHER);
export type ShopListQuery = z.output<typeof shopListQuerySchema>;

export const searchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(SEARCH_MIN_LETTERS, `Type at least ${SEARCH_MIN_LETTERS} letters`)
      .max(50, 'Search can have at most 50 characters'),
    ...pinQueryFields,
  })
  .refine(bothOrNeither, BOTH_OR_NEITHER);
export type SearchQuery = z.output<typeof searchQuerySchema>;

// ---------- Student app: saved delivery addresses (doc 01 S-ADDR-01) ----------

export const ADDRESS_LABELS = ['hostel', 'pg', 'home', 'other'] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

/** A student can save up to 10 addresses [Proposal]. */
export const MAX_ADDRESSES = 10;

const optionalText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `${what} can have at most ${max} characters`)
    .optional()
    .transform((v) => (v ? v : undefined)); // an empty box means "none"

export const addressInputSchema = z.object({
  label: z.enum(ADDRESS_LABELS).default('other'),
  /** Building / hostel / PG name, room or flat. */
  addressLine: z
    .string()
    .trim()
    .min(3, 'Write the building and room or flat (at least 3 characters)')
    .max(150, 'The address can have at most 150 characters'),
  landmark: optionalText(100, 'The landmark'),
  /** Note for the rider, e.g. "Call when you reach Gate 2". */
  note: optionalText(200, 'The note'),
  /** The map pin: the exact place to meet the rider (required). */
  pin: latLngSchema,
  /** GPS accuracy in metres when the pin came from "Use current location". */
  pinAccuracyM: z.number().int().min(0).max(100_000).optional(),
  /** Make this the address in use. The first saved address always becomes the default. */
  isDefault: z.boolean().optional(),
});
export type AddressInput = z.input<typeof addressInputSchema>;
export type AddressData = z.output<typeof addressInputSchema>;

/** Editing sends the whole address again (the edit form always has every field). */
export const addressUpdateSchema = addressInputSchema.omit({ isDefault: true });
export type AddressUpdate = z.output<typeof addressUpdateSchema>;

// ---------- Rider app ----------

export const RIDER_STATES = ['offline', 'available', 'busy'] as const;
export type RiderState = (typeof RIDER_STATES)[number];

export const KYC_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

/** Home switch. Going Available needs the phone's current location (doc 03 R-STATE-01). */
export const riderStateSchema = z
  .object({ state: z.enum(RIDER_STATES), location: latLngSchema.optional() })
  .refine((v) => v.state !== 'available' || v.location, {
    message: 'Turn on location to go Available',
    path: ['location'],
  });
export type RiderStateInput = z.infer<typeof riderStateSchema>;

/** A location update from the rider app. */
export const riderLocationSchema = latLngSchema.extend({
  accuracyM: z.number().int().min(0).max(100_000).optional(),
});
export type RiderLocationInput = z.infer<typeof riderLocationSchema>;

/** Help screen: report an accident or a problem. Momu gets the last location at once. */
export const riderSosSchema = z.object({
  kind: z.enum(['accident', 'problem']),
  note: z.string().trim().max(300).optional(),
  location: latLngSchema.optional(),
});
export type RiderSosInput = z.infer<typeof riderSosSchema>;

/** "Heading to": the area the rider is going towards, or null to clear it (doc 03 R-HEAD-01). */
export const riderHeadingSchema = z.object({ areaId: z.uuid().nullable() });
export type RiderHeadingInput = z.infer<typeof riderHeadingSchema>;

// ---------- Rider app: doing a delivery (doc 03 section 5.4) ----------

/** "Arrived at shop", "Arrived at the pin", "Mark Undelivered": where the rider is now. */
export const riderAtPlaceSchema = z.object({ location: latLngSchema });
export type RiderAtPlaceInput = z.infer<typeof riderAtPlaceSchema>;

/** "Picked up": the rider confirms they checked the packets (doc 03 R-ORD-01). */
export const riderPickupSchema = z.object({ itemsChecked: z.literal(true, 'Check the packets first') });
export type RiderPickupInput = z.infer<typeof riderPickupSchema>;

/** "Delivered": the student's 4-digit code, the rider's place, and (cash orders) cash taken. */
export const riderDeliverSchema = z.object({
  code: z.string().regex(/^\d{4}$/, 'Enter the 4-digit code from the student'),
  location: latLngSchema,
  cashCollected: z.boolean().optional(),
});
export type RiderDeliverInput = z.infer<typeof riderDeliverSchema>;

/** Call buttons: only during an active order (doc 03 R-ORD-03). */
export const riderCallSchema = z.object({ to: z.enum(['shop', 'student']) });
export type RiderCallInput = z.infer<typeof riderCallSchema>;

/** "Can't do this order?" before pick up (doc 03 R-ORD-07). "Other" needs a few words. */
export const RIDER_CANCEL_REASONS = ['bike_problem', 'emergency', 'other'] as const;
export const riderCancelSchema = z
  .object({ reason: z.enum(RIDER_CANCEL_REASONS), note: z.string().trim().max(200).optional() })
  .refine((v) => v.reason !== 'other' || (v.note?.length ?? 0) >= 3, { message: 'Write the reason', path: ['note'] });
export type RiderCancelInput = z.infer<typeof riderCancelSchema>;

/** "Problem at the shop?" (doc 03 R-ORD-08): Momu is told and calls the rider. */
export const RIDER_PROBLEMS = ['shop_closed', 'food_late', 'wrong_packet', 'other'] as const;
export const riderProblemSchema = z.object({ kind: z.enum(RIDER_PROBLEMS), note: z.string().trim().max(300).optional() });
export type RiderProblemInput = z.infer<typeof riderProblemSchema>;

/** History screen (doc 03 R-HIS-01): newest first, 20 at a time; `before` = the last one's time. */
export const riderHistoryQuerySchema = z.object({
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type RiderHistoryQuery = z.infer<typeof riderHistoryQuerySchema>;

// ───────────── Money: shop earnings and payouts (doc 02 P-MONEY, doc 04 A-MONEY-01) ─────────────

export const earningsQuerySchema = z.object({ period: z.enum(EARNINGS_PERIODS).default('today') });
export type EarningsQuery = z.output<typeof earningsQuerySchema>;

/** Admin: make a payout of everything owed to a shop so far. */
export const payoutCreateSchema = z.object({ shopId: z.uuid() });
export type PayoutCreateInput = z.output<typeof payoutCreateSchema>;

/** Admin: the owner paid it by UPI; the UPI/bank reference (UTR) is needed. */
export const payoutPaidSchema = z.object({
  utrRef: z
    .string()
    .trim()
    .min(6, 'Type the UPI or bank reference (UTR)')
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, 'Letters and numbers only'),
});
export type PayoutPaidInput = z.output<typeof payoutPaidSchema>;
