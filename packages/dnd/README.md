# kanban-dnd

A drag-and-drop library for React Kanban boards: sortable cards and lists, ghost indicators and FLIP animations.

## Status

Usable for pointer-driven boards, with these limits:

- Two item types only: `card` (dropped on lists) and `list` (dropped on a board).
- No automatic scrolling while dragging, and no virtualised lists.
- Keyboard dragging moves the item 50 px per arrow key instead of one position at a time, and moves are not announced to screen readers.
- Tested in jsdom; there is no browser test suite yet.

## Installation

```bash
npm install kanban-dnd
```

React 18 or later is required. The quick start sets `data-dnd-id` explicitly
for kanban-dnd 1.0.0 on npm. The source version also supplies it through `attributes`.

## Features

- **Pointer and keyboard dragging** with an activation delay, so clicks still work
- **Ghost indicators** - drop zones that appear after a configurable hover delay
- **FLIP animations** - smooth movement after a reorder
- **Headless** - bring your own styles
- **TypeScript** types included

## Quick Start

A complete board with two lists. It has no other dependencies; paste it into a React app and render `<App />`.

```tsx
import { useState } from 'react';
import {
  DndProvider,
  moveBetweenLists,
  reorder,
  useDroppable,
  useSortable,
  type DragItem,
  type DropTarget,
  type InsertPosition,
} from 'kanban-dnd';

interface CardData { id: string; title: string }
interface ListData { id: string; cards: CardData[] }

const initialLists: ListData[] = [
  { id: 'todo', cards: [{ id: 'a', title: 'Write docs' }, { id: 'b', title: 'Fix bug' }] },
  { id: 'done', cards: [{ id: 'c', title: 'Ship it' }] },
];

export function App() {
  const [lists, setLists] = useState(initialLists);

  const handleDragEnd = (item: DragItem, _target: DropTarget | null, position: InsertPosition | null) => {
    if (!position || !('listId' in item.data)) return;
    const { listId: from, index } = item.data;
    const to = position.listId;

    setLists((current) => {
      const cardsOf = (id: string) => current.find((list) => list.id === id)?.cards ?? [];
      const changed: Record<string, CardData[]> = {};
      if (from === to) {
        changed[to] = reorder(cardsOf(from), index, position.index);
      } else {
        const moved = moveBetweenLists(cardsOf(from), cardsOf(to), index, position.index);
        changed[from] = moved.source;
        changed[to] = moved.destination;
      }
      return current.map((list) => ({ ...list, cards: changed[list.id] ?? list.cards }));
    });
  };

  return (
    <DndProvider onDragEnd={handleDragEnd}>
      <div style={{ display: 'flex', gap: 16 }}>
        {lists.map((list) => <List key={list.id} list={list} />)}
      </div>
    </DndProvider>
  );
}

function List({ list }: { list: ListData }) {
  const { setNodeRef, isOver } = useDroppable({ id: list.id, type: 'list', accepts: ['card'] });

  return (
    <div ref={setNodeRef} style={{ width: 240, minHeight: 200, background: isOver ? '#dbeafe' : '#f3f4f6' }}>
      {list.cards.map((card, index) => (
        <Card key={card.id} card={card} index={index} listId={list.id} />
      ))}
    </div>
  );
}

function Card({ card, index, listId }: { card: CardData; index: number; listId: string }) {
  const { setNodeRef, style, attributes, listeners } = useSortable({
    id: card.id,
    type: 'card',
    index,
    containerId: listId,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-dnd-id={card.id}
      style={{ ...style, padding: 12, margin: 8, background: 'white', touchAction: 'none' }}
    >
      {card.title}
    </div>
  );
}
```

How the parts work together:

- Every list needs `useDroppable`, and every card needs `useSortable` with `containerId` set to its list id. Without a droppable list, `onDragEnd` gets no position.
- Spread `attributes` on the same element as `setNodeRef` and keep `data-dnd-id` there so drop positions work in 1.0.0 too.
- For cards, `position.index` is the index after the dragged card has been removed, so it can be passed directly to `reorder` and `moveBetweenLists`.
- `position` is `null` when the item was dropped where nothing accepts it.
- `item.data` holds `listId` and `index`. Look up your own data by `item.id`.
- `touchAction: 'none'` lets touch users drag a card instead of scrolling the page.

To drag lists as well, use `useSortable` with `type: 'list'`, and make the board a `useDroppable` with `type: 'board'`, `accepts: ['list']` and a `sortableSelector` that matches only the list elements. The [example app](https://github.com/GeorgeQLe/new-dnd/tree/master/example-dnd-app) shows a full board.

## Advanced Usage

### Ghost Indicators for Cards

```tsx
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { useCardDragAnimation, useDndContext, useDroppable } from 'kanban-dnd';

/** A drop list that shows a ghost where the card will land once the pointer rests. */
export function GhostList({ id, cards }: { id: string; cards: { id: string; node: ReactNode }[] }) {
  const { state } = useDndContext();
  const { setNodeRef, isOver } = useDroppable({ id, type: 'list', accepts: ['card'] });
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  const dragging = state.status === 'dragging' ? state : null;
  const source = dragging && 'listId' in dragging.item.data ? dragging.item.data : null;
  const pointer = dragging?.current ?? null;

  // The hook works in coordinates relative to the list
  const mousePosition = useMemo(() => {
    if (!container || !pointer || !isOver) return null;
    const rect = container.getBoundingClientRect();
    return { x: pointer.x - rect.left, y: pointer.y - rect.top };
  }, [container, pointer, isOver]);

  const { ghost, ghostVisible } = useCardDragAnimation({
    container,
    mousePosition,
    sourceListId: source?.listId ?? null,
    draggedIndex: source?.index,
    destListId: id,
    cardCount: cards.length,
    enabled: isOver,
    hoverDelay: 400, // ms the pointer must rest before the ghost shows
  });
  const ghostAt = (gap: number) =>
    ghostVisible && ghost?.p === gap ? <div className="ghost" style={{ height: 48 }} /> : null;

  return (
    <div ref={setNodeRef}>
      <div ref={setContainer} style={{ minHeight: 200 }}>
        {ghostAt(0)}
        {cards.map((card, index) => (
          <Fragment key={card.id}>
            {card.node}
            {ghostAt(index + 1)}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
```

### Ghost Indicators for Lists

`useListDragAnimation` does the same for horizontal lists. It returns `ghostVisible` and a `ghostSlot` that is a list index, `'LEFT_END'` or `'RIGHT_END'`. Pass the board element as `container` and an `itemSelector` that matches your list elements (default `[data-slot="kanban-list"]`).

## API Reference

### Hooks

| Hook | Description |
|------|-------------|
| `useDraggable` | Make an element draggable |
| `useDroppable` | Make an element a drop target |
| `useSortable` | Combined draggable + droppable for sortable items |
| `useCardDragAnimation` | Card drag animations with ghost indicators |
| `useListDragAnimation` | List drag animations with ghost indicators |
| `useFLIPAnimation` | Smooth layout animations on reorder. Call `snapshot()` before the state update and `animate()` in a layout effect after it |
| `useDragOverlay` | Floating drag preview |

### Context

| Export | Description |
|--------|-------------|
| `DndProvider` | Context provider - wrap your app |
| `useDndContext` | Access current drag state. Re-renders on every pointer move |
| `useDndSelector(selector)` | Read one value from the drag state. Re-renders only when that value changes |
| `useDndActions` | Stable drag actions. Never re-renders |
| `useIsDragging` | Boolean helper for drag state |
| `useActiveDragItem` | Get the currently dragged item |

### Utilities

| Function | Description |
|----------|-------------|
| `reorder(list, startIndex, endIndex)` | Reorder array items |
| `moveBetweenLists(source, dest, srcIdx, destIdx)` | Move between arrays |
| `calculateNewIndex(draggedIndex, gapIndex)` | Convert gap to insertion index |

## TypeScript

Full TypeScript support with exported types:

```tsx
import type {
  DragItem,
  DropTarget,
  InsertPosition,
  CardGhost,
  CardHoverTarget,
  DragState,
} from 'kanban-dnd';
```

## License

MIT
