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
