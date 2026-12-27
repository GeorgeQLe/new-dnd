import { useDroppable, useSortable } from "../src";

export interface Column {
  id: string;
  cards: string[];
}

/** Lists are 100 wide and 400 high; cards are 100 high, stacked from the top. */
export function Board({ columns }: { columns: Column[] }) {
  return columns.map((column, x) => <List key={column.id} column={column} x={x * 100} />);
}

function List({ column, x }: { column: Column; x: number }) {
  const { setNodeRef } = useDroppable({ id: column.id, type: "list", accepts: ["card"] });
  return (
    <div ref={setNodeRef} data-rect={`${x},0,100,400`}>
      {column.cards.map((id, index) => (
        <Card key={id} id={id} index={index} listId={column.id} x={x} />
      ))}
    </div>
  );
}

function Card({ id, index, listId, x }: { id: string; index: number; listId: string; x: number }) {
  const sortable = useSortable({ id, type: "card", index, containerId: listId });
  return (
    <div
      id={id}
      data-dnd-id={id}
      data-rect={`${x},${index * 100},100,100`}
      ref={sortable.setNodeRef}
      style={sortable.style}
      {...sortable.attributes}
      {...sortable.listeners}
    />
  );
}
