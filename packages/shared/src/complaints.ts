import { z } from 'zod';
import { ORDER_RULES } from './order-rules';

/**
 * Complaints (doc 01 S-HELP-01, doc 05 complaints table). Raised by the student from the order
 * screen, up to 30 minutes after delivery; decided by Momu (admin panel, A-CMP-01).
 */
export const COMPLAINT_TYPES = {
  missing_item: 'Missing item',
  wrong_item: 'Wrong item',
  spilled: 'Spilled or damaged',
  quality: 'Bad quality',
  late: 'Late',
  not_received: 'Not received',
  other: 'Other',
} as const;
export type ComplaintType = keyof typeof COMPLAINT_TYPES;
const TYPE_KEYS = Object.keys(COMPLAINT_TYPES) as [ComplaintType, ...ComplaintType[]];

/** These need a photo (camera or gallery). */
export const COMPLAINT_PHOTO_NEEDED: readonly ComplaintType[] = ['missing_item', 'wrong_item', 'spilled', 'quality'];
/** For these the student ticks which items. */
export const COMPLAINT_ITEMS_NEEDED: readonly ComplaintType[] = ['missing_item', 'wrong_item'];

/** Who was at fault, set with the decision (doc 05 fault_party). */
export const FAULT_PARTIES = ['shop', 'rider', 'student', 'momu', 'unclear', 'none'] as const;
export type FaultParty = (typeof FAULT_PARTIES)[number];

/** Photos are shrunk on the phone first (about 150 KB); the server takes up to 2 MB (doc 05 files). */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/webp'] as const;

/** A photo sent inside JSON, as base64 (no separate upload step in the pilot). */
export const photoUploadSchema = z.object({
  mime: z.enum(PHOTO_TYPES),
  /** base64 of the file; 4 characters carry 3 bytes. */
  base64: z
    .string()
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Photo is not valid')
    .max(Math.ceil(PHOTO_MAX_BYTES / 3) * 4, 'Photo is too big (up to 2 MB)'),
});
export type PhotoUpload = z.infer<typeof photoUploadSchema>;

export const complaintSchema = z
  .object({
    type: z.enum(TYPE_KEYS),
    text: z.string().trim().max(500).optional(),
    /** Order item ids, for missing or wrong items. */
    itemIds: z.array(z.uuid()).max(50).optional(),
    photo: photoUploadSchema.optional(),
  })
  .superRefine((c, ctx) => {
    if (COMPLAINT_PHOTO_NEEDED.includes(c.type) && !c.photo) {
      ctx.addIssue({ code: 'custom', path: ['photo'], message: 'Add a photo of the problem' });
    }
    if (COMPLAINT_ITEMS_NEEDED.includes(c.type) && !c.itemIds?.length) {
      ctx.addIssue({ code: 'custom', path: ['itemIds'], message: 'Tick the items with the problem' });
    }
    if (c.type === 'other' && !c.text) {
      ctx.addIssue({ code: 'custom', path: ['text'], message: 'Tell us what went wrong' });
    }
  });
export type ComplaintInput = z.infer<typeof complaintSchema>;

/** Momu's decision on a complaint (admin panel). A refund goes to Momu credit up to ₹300. */
export const complaintDecisionSchema = z.object({
  approve: z.boolean(),
  refundPaise: z.number().int().min(0).max(500_000).default(0),
  fault: z.enum(FAULT_PARTIES),
  note: z.string().trim().min(2).max(300),
});
export type ComplaintDecisionInput = z.infer<typeof complaintDecisionSchema>;

/** Last moment a complaint can be raised for an order delivered at `deliveredAt`. */
export function complaintOpenUntil(deliveredAt: Date, rules = ORDER_RULES): Date {
  return new Date(deliveredAt.getTime() + rules.complaintWindowMin * 60_000);
}

/** Byte size of a base64 string (without decoding it). */
export function base64Bytes(base64: string): number {
  const pad = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return (base64.length / 4) * 3 - pad;
}
