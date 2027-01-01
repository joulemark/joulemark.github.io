import { getViteConfig } from 'astro/config';

// Integration tests render components, layouts, and pages, and inspect the built site.
export default getViteConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/{components,layouts,pages}/**/*.astro'],
      reportsDirectory: 'coverage/integration',
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
