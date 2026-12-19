/*
 * Kept out of schemas.ts on purpose: the student app's first screen needs this number,
 * and anything it imports from schemas.ts also brings zod (about 25 KB) into the first download.
 */

/** Doc 01 S-BRW-02: search shop names and dish names, at least 2 letters. */
export const SEARCH_MIN_LETTERS = 2;
