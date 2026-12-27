import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVATION_DELAY, DndProvider } from "../src";
import { Board } from "./board";
import { key, mount, pointer, unmountAll } from "./helpers";

const columns = [
  { id: "todo", cards: ["a", "b", "c"] },
  { id: "done", cards: ["d"] },
];

function setup() {
  const handlers = { onDragStart: vi.fn(), onDragEnd: vi.fn(), onDragCancel: vi.fn() };
  const host = mount(
    <DndProvider {...handlers}>
      <Board columns={columns} />
    </DndProvider>
  );
  return { ...handlers, card: (id: string) => host.querySelector(`#${id}`)! };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

describe("pointer drag", () => {
  it("reports the position within the same list", () => {
    const { card, onDragEnd } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    pointer(document, "pointermove", 50, 240);
    pointer(document, "pointerup", 50, 240);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    const [item, target, position] = onDragEnd.mock.calls[0];
    expect(item).toMatchObject({ id: "a", type: "card", data: { listId: "todo", index: 0 } });
    expect(target.id).toBe("todo");
    expect(position).toMatchObject({ listId: "todo", index: 1 });
  });

  it("reports the position in another list", () => {
    const { card, onDragEnd } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    pointer(document, "pointermove", 160, 300);
    pointer(document, "pointerup", 160, 300);
    expect(onDragEnd.mock.calls[0][2]).toMatchObject({ listId: "done", index: 1 });
  });

  it("reports the start once when movement starts the drag before the delay", () => {
    const { card, onDragStart } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    pointer(document, "pointermove", 50, 100);
    pointer(document, "pointermove", 50, 120);
    vi.advanceTimersByTime(1000);
    pointer(document, "pointerup", 50, 120);
    expect(onDragStart).toHaveBeenCalledTimes(1);
  });

  it("reports the start once when the delay starts the drag", () => {
    const { card, onDragStart, onDragEnd } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    act(() => vi.advanceTimersByTime(ACTIVATION_DELAY));
    pointer(document, "pointermove", 160, 300);
    pointer(document, "pointerup", 160, 300);
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd.mock.calls[0][2]).toMatchObject({ listId: "done" });
  });

  it("treats a short click as a cancel, not a drag", () => {
    const { card, onDragStart, onDragEnd, onDragCancel } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    pointer(document, "pointerup", 51, 50);
    vi.runAllTimers();
    expect(onDragStart).not.toHaveBeenCalled();
    expect(onDragEnd).not.toHaveBeenCalled();
    expect(onDragCancel).toHaveBeenCalledTimes(1);
  });

  it("cancels on Escape", () => {
    const { card, onDragEnd, onDragCancel } = setup();
    pointer(card("a"), "pointerdown", 50, 50);
    pointer(document, "pointermove", 160, 300);
    key(document, "Escape");
    pointer(document, "pointerup", 160, 300);
    expect(onDragCancel).toHaveBeenCalledTimes(1);
    expect(onDragEnd).not.toHaveBeenCalled();
  });
});

describe("keyboard drag", () => {
  it("picks up, moves and drops", () => {
    const { card, onDragStart, onDragEnd } = setup();
    key(card("a"), " ");
    expect(onDragStart).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 4; i++) key(card("a"), "ArrowDown");
    key(card("a"), " ");
    expect(onDragEnd.mock.calls[0][2]).toMatchObject({ listId: "todo", index: 2 });
  });
});
