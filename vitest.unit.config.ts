import { getViteConfig } from 'astro/config';

// Unit tests cover the TypeScript logic.
export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reportsDirectory: 'coverage/unit',
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
