import { afterEach, describe, expect, it, vi } from "vitest";
import { DndProvider, useDndContext, useDroppable, useSortable } from "../src";
import { mount, pointer, unmountAll } from "./helpers";

const CARDS = 50;
let cardRenders = 0;
let contextRenders = 0;

function Card({ id, index }: { id: string; index: number }) {
  cardRenders++;
  const { setNodeRef, attributes, listeners } = useSortable({ id, type: "card", index, containerId: "list" });
  return (
    <div id={id} data-rect={`0,${index * 100},100,100`} ref={setNodeRef} {...attributes} {...listeners} data-dnd-id={id} />
  );
}

function List() {
  const { setNodeRef } = useDroppable({ id: "list", type: "list", accepts: ["card"] });
  return (
    <div ref={setNodeRef} data-rect={`0,0,100,${CARDS * 100}`}>
      {Array.from({ length: CARDS }, (_, i) => <Card key={i} id={`card-${i}`} index={i} />)}
    </div>
  );
}

function ContextReader() {
  contextRenders++;
  const { state } = useDndContext();
  return <output>{state.status === "dragging" ? state.current.y : state.status}</output>;
}

afterEach(unmountAll);

describe("cost of a pointer move", () => {
  it("re-renders only the cards whose own state changed", () => {
    const host = mount(
      <DndProvider>
        <List />
        <ContextReader />
      </DndProvider>
    );
    pointer(host.querySelector("#card-0")!, "pointerdown", 50, 50);
    pointer(document, "pointermove", 50, 220);

    // Stays above the middle of the same card: only the dragged card follows
    cardRenders = contextRenders = 0;
    pointer(document, "pointermove", 50, 230);
    expect(cardRenders).toBe(1);

    // Another insert position: the dragged card and the two indicator cards
    cardRenders = 0;
    pointer(document, "pointermove", 50, 330);
    expect(cardRenders).toBe(3);

    // useDndContext still sees every move
    expect(contextRenders).toBe(2);
    expect(host.querySelector("output")!.textContent).toBe("330");
    pointer(document, "pointerup", 50, 330);
  });

  it("measures the list once per move, not every card wrapper", () => {
    const host = mount(<DndProvider><List /></DndProvider>);
    pointer(host.querySelector("#card-0")!, "pointerdown", 50, 50);
    pointer(document, "pointermove", 50, 120);
    const measure = vi.spyOn(Element.prototype, "getBoundingClientRect");
    pointer(document, "pointermove", 50, 130);
    // the list, plus card-1 whose midpoint already lies below the pointer
    expect(measure).toHaveBeenCalledTimes(2);
    measure.mockRestore();
    pointer(document, "pointerup", 50, 130);
  });
});
