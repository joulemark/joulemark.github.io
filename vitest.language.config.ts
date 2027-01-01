import { defineConfig } from 'vitest/config';

// Checks the translation files. No code coverage applies.
export default defineConfig({ test: { include: ['tests/language/**/*.test.ts'] } });
