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

## License

MIT
