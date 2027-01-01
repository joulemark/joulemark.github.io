import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://joulemark.dev',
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
