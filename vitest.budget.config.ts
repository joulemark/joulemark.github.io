import { defineConfig } from 'vitest/config';

// Measures the built pages against budget.json. No code coverage applies.
export default defineConfig({
  test: { include: ['tests/budget/**/*.test.ts'], disableConsoleIntercept: true },
});
