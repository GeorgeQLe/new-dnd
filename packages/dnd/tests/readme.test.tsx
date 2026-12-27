import { readFileSync } from "node:fs";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../examples/quick-start";
import { GhostList } from "../examples/ghost-list";
import { DndProvider, useSortable } from "../src";
import { mount, pointer, unmountAll } from "./helpers";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n").trim();

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

describe("README", () => {
  it("includes the card ID even with the published 1.0.0 attributes", () => {
    expect(read("../examples/quick-start.tsx")).toContain("data-dnd-id={card.id}");
  });

  it("shows the example files as they are", () => {
    const readme = read("../README.md");
    expect(readme).toContain(read("../examples/quick-start.tsx"));
    expect(readme).toContain(read("../examples/ghost-list.tsx"));
  });
});

/** Two columns, cards 100 high; read again after each move because cards change place. */
function layOut(host: HTMLElement) {
  const lists = [...host.querySelectorAll('[style*="width: 240px"]')];
  lists.forEach((list, x) => {
    list.setAttribute("data-rect", `${x * 300},0,240,400`);
    [...list.children].forEach((card, y) => card.setAttribute("data-rect", `${x * 300},${y * 100},240,100`));
  });
  return lists.map((list) => [...list.children].map((card) => card.textContent));
}

describe("quick start", () => {
  function drag(host: HTMLElement, title: string, x: number, y: number) {
    const card = [...host.querySelectorAll("[role=button]")].find((el) => el.textContent === title)!;
    pointer(card, "pointerdown", 50, 50);
    pointer(document, "pointermove", x - 10, y);
    pointer(document, "pointermove", x, y);
    pointer(document, "pointerup", x, y);
    act(() => vi.advanceTimersByTime(200));
  }

  it("reorders cards within a list and moves them between lists", () => {
    const host = mount(<App />);
    expect(layOut(host)).toEqual([["Write docs", "Fix bug"], ["Ship it"]]);
    drag(host, "Write docs", 100, 190);
    expect(layOut(host)).toEqual([["Fix bug", "Write docs"], ["Ship it"]]);
    drag(host, "Write docs", 400, 90);
    expect(layOut(host)).toEqual([["Fix bug"], ["Ship it", "Write docs"]]);
    drag(host, "Fix bug", 400, 60);
    expect(layOut(host)).toEqual([[], ["Ship it", "Fix bug", "Write docs"]]);
  });
});

describe("ghost list", () => {
  function Card({ id, index }: { id: string; index: number }) {
    const { setNodeRef, attributes, listeners } = useSortable({ id, type: "card", index, containerId: "list" });
    return <div id={id} ref={setNodeRef} data-rect={`0,${index * 100},100,100`} {...attributes} {...listeners} />;
  }

  it("shows the ghost after the pointer rests", () => {
    const host = mount(
      <DndProvider>
        <GhostList id="list" cards={["a", "b", "c"].map((id, index) => ({ id, node: <Card id={id} index={index} /> }))} />
      </DndProvider>
    );
    host.firstElementChild!.setAttribute("data-rect", "0,0,100,300");
    host.firstElementChild!.firstElementChild!.setAttribute("data-rect", "0,0,100,300");
    pointer(host.querySelector("#a")!, "pointerdown", 50, 50);
    pointer(document, "pointermove", 50, 270);
    pointer(document, "pointermove", 50, 280);
    expect(host.querySelector(".ghost")).toBeNull();
    act(() => vi.advanceTimersByTime(400));
    expect(host.querySelector("#c")!.nextElementSibling?.className).toBe("ghost");
    pointer(document, "pointerup", 50, 280);
    expect(host.querySelector(".ghost")).toBeNull();
  });
});
