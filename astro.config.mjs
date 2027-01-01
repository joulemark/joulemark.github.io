import { defineConfig } from 'astro/config';
import { SITE } from './src/lib/site.ts';

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  // Content Security Policy: first-party resources only.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
      ],
    },
  },
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
