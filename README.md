# kanban-dnd

A custom drag-and-drop library for React Kanban boards, with ghost indicators and FLIP animations.

## Packages

- **`packages/dnd`** - The core drag-and-drop library
- **`example-dnd-app`** - Next.js example application demonstrating the library

## Using the library

```bash
npm install kanban-dnd
```

The [package README](packages/dnd/README.md) has a complete quick start, the current limits and the API reference.

## Development

```bash
# Install dependencies
npm install

# Run the example app
npm run dev

# Build the library
npm run build

# Check the library
npm run typecheck --workspace kanban-dnd
npm run lint --workspace kanban-dnd
npm test --workspace kanban-dnd
```

## Check the package locally

From the repository root, install the library workspace and run the consumer check.

```sh
npm ci --workspace kanban-dnd
npm run test:package --workspace kanban-dnd
```

The check builds a tarball, installs it offline in a temporary project and runs typed ES module and CommonJS consumers. It uses the workspace's React and TypeScript installations. The fixture and tarball are removed when the check finishes.

## License

MIT
