import { describe, expect, it } from "vitest";
import {
  calculateNewIndex,
  closestCenter,
  moveBetweenLists,
  reorder,
  type DroppableRegistration,
  type Rect,
} from "../src";

const rect = (left: number, top: number, width: number, height: number): Rect => ({
  left, top, width, height, right: left + width, bottom: top + height,
});
const list = (id: string, extra: Partial<DroppableRegistration> = {}): DroppableRegistration => ({
  id, type: "list", element: document.createElement("div"), accepts: ["card"], disabled: false, ...extra,
});

describe("array helpers", () => {
  it("reorders without changing the input", () => {
    const input = ["a", "b", "c", "d"];
    expect(reorder(input, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(reorder(input, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(input).toEqual(["a", "b", "c", "d"]);
  });

  it("moves an item between lists", () => {
    expect(moveBetweenLists(["a", "b"], ["x", "y"], 1, 1)).toEqual({
      source: ["a"],
      destination: ["x", "b", "y"],
    });
  });

  it("converts a gap to an insertion index", () => {
    expect(calculateNewIndex(0, 2)).toBe(1);
    expect(calculateNewIndex(3, 1)).toBe(1);
  });
});

describe("closestCenter", () => {
  const rects = new Map([
    ["near", rect(0, 0, 100, 100)],
    ["far", rect(500, 0, 100, 100)],
  ]);

  it("picks the nearest container that accepts the item", () => {
    const targets = new Map([["near", list("near")], ["far", list("far")]]);
    expect(closestCenter({ x: 60, y: 60 }, targets, rects, "card")?.id).toBe("near");
  });

  it("skips disabled containers and other item types", () => {
    const targets = new Map([["near", list("near", { disabled: true })], ["far", list("far")]]);
    expect(closestCenter({ x: 60, y: 60 }, targets, rects, "card")?.id).toBe("far");
    expect(closestCenter({ x: 60, y: 60 }, targets, rects, "list")).toBeNull();
  });
});
