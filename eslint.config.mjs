import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  {
    // Generated bundles, vendored assets, and concatenated SPA script fragments.
    // klozdesk/build.mjs stitches klozdesk/modules/** into one shared-scope script
    // and validates it with esbuild + vm.Script; individual fragments are not
    // standalone modules and cannot be parsed or linted in isolation.
    ignores: [
      '.next/**',
      'next-env.d.ts',
      'klozdesk/assets/**',
      'klozdesk/modules/**',
      'klozdesk/tests/**',
      'public/app/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
];

export default config;
