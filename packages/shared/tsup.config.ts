import { defineConfig } from 'tsup';

/*
 * ESM (used by the web apps): one file per source file, so an app's bundler can leave
 * out what a screen doesn't use. The form schemas (and zod with them) then load only
 * with the screens that check a form, not with the first screen.
 * CJS (used by the API): one file, as before.
 */
export default defineConfig([
  {
    entry: ['src/*.ts', '!src/*.test.ts'],
    format: ['esm'],
    splitting: true,
    dts: { entry: 'src/index.ts' },
    // dist is emptied by the build script first: both builds run at the same time.
  },
  {
    entry: ['src/index.ts'],
    format: ['cjs'],
  },
]);
