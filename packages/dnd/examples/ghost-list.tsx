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
