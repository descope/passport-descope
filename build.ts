import { rmSync } from 'node:fs';
import { $ } from 'bun';

rmSync('dist', { recursive: true, force: true });

const options = {
  entrypoints: ['src/index.ts'],
  outdir: 'dist',
  target: 'node',
  packages: 'external',
} satisfies Bun.BuildConfig;

await Bun.build({ ...options, format: 'esm', naming: 'index.js' });
// Keep `require('passport-descope')` returning the strategy class itself
await Bun.build({
  ...options,
  format: 'cjs',
  naming: 'index.cjs',
  footer: 'module.exports = module.exports.default;',
});
await $`tsc -p tsconfig.build.json`;
