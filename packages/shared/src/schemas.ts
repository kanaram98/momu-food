import { z } from 'zod';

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

// ---------- Shop app: orders ----------

export const acceptOrderSchema = z.object({ prepMin: z.number().int().min(5).max(90) });

export const REJECT_REASONS = ['item_not_available', 'shop_closing', 'too_busy', 'other'] as const;
export const rejectOrderSchema = z
  .object({ reason: z.enum(REJECT_REASONS), note: z.string().trim().max(200).optional() })
  .refine((v) => v.reason !== 'other' || (v.note && v.note.length > 0), {
    message: 'Write the reason',
    path: ['note'],
  });
export type RejectOrderInput = z.infer<typeof rejectOrderSchema>;

// ---------- Student app: placing an order ----------

export const placeOrderSchema = z.object({
  shopId: z.uuid(),
  items: z
    .array(z.object({ menuItemId: z.uuid(), qty: z.number().int().min(1).max(50) }))
    .min(1)
    .max(30)
    .refine((list) => new Set(list.map((i) => i.menuItemId)).size === list.length, 'Each item once; use qty'),
  paymentMethod: z.literal('cod'), // online payments come in Phase 5
  /** A new random id per checkout; tapping "Place order" twice sends the same one. */
  idempotencyKey: z.string().min(8).max(64),
  drop: z.object({
    line: z.string().trim().min(5).max(200),
    landmark: z.string().trim().max(100).optional(),
    riderNote: z.string().trim().max(200).optional(),
    /** The map pin: the exact place to meet the rider (required, doc 01). */
    pin: latLngSchema,
  }),
  note: z.string().trim().max(200).optional(),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

// ---------- Student app: shop list (doc 01 S-BRW-01) ----------

/** ?lat=..&lng=.. = the pin of the address in use. Both or neither. */
export const shopListQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((q) => (q.lat === undefined) === (q.lng === undefined), 'Send both lat and lng, or neither');
export type ShopListQuery = z.output<typeof shopListQuerySchema>;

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
