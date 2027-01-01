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

# Run unit, integration, and end-to-end tests
test: test-unit build test-integration test-e2e

# Test the logic and the language files
test-unit:
    pnpm run test:unit

# Test the built pages (needs `just build`)
test-integration:
    pnpm run test:integration

# Test the built site in real browsers (needs `just build`)
test-e2e:
    pnpm run test:e2e

# Build the static site into dist/
build:
    pnpm run build

# Start the development server
dev:
    pnpm run dev

# Everything CI runs
ci: lint test
    pnpm audit --audit-level=high
