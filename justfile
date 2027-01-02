# Recipes follow the contract in joulemark/pipelines (docs/just-contract.md).

# Install the pinned dependencies and the test browsers
install:
    pnpm install --frozen-lockfile
    pnpm exec playwright install chromium firefox

# Check formatting, types, and static rules
lint:
    pnpm run format:check
    pnpm run check
    pnpm run lint

# Run all tests; unit, integration, and end-to-end each need 90 % coverage
test: test-language test-unit build test-integration test-e2e budget

# Check the translation files
test-language:
    pnpm run test:language

# Test the TypeScript logic
test-unit:
    pnpm run test:unit

# Test components, pages, and the built site (needs `just build`)
test-integration:
    pnpm run test:integration

# Test the built site in real browsers (needs `just build`)
test-e2e:
    pnpm run test:e2e

# Check the page weight against budget.json (needs `just build`)
budget:
    pnpm run test:budget

# Build the static site into dist/
build:
    pnpm run build

# Start the development server
dev:
    pnpm run dev

# Everything CI runs
ci: lint test
    pnpm audit --audit-level=high
