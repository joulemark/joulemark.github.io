# Recipes follow the contract in joulemark/pipelines (docs/just-contract.md).

# Install the pinned dependencies
install:
    npm ci --ignore-scripts

# Check formatting, types, and static rules
lint:
    npm run format:check
    npm run check

# Run the tests
test:
    npm test

# Build the static site into dist/
build:
    npm run build

# Start the development server
dev:
    npm run dev

# Everything CI runs
ci: lint test build
    npm audit --audit-level=high
