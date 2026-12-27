import { act, useLayoutEffect, useRef, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useFLIPAnimation, useSingleFLIP } from "../src";
import { mount, unmountAll } from "./helpers";

const animate = vi.fn(function (this: Element, keyframes: unknown) {
  return { finished: new Promise(() => {}), cancel: () => {}, id: this.id, keyframes };
});

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});
afterEach(unmountAll);

const animated = () =>
  animate.mock.calls.map((call, i) => [
    animate.mock.contexts[i].id,
    (call[0] as { transform: string }[])[0].transform,
  ]);

it("useSingleFLIP animates from the position before the change", () => {
  let move!: (x: number) => void;
  function Box() {
    const [x, setX] = useState(0);
    move = setX;
    const ref = useRef<HTMLDivElement>(null);
    useSingleFLIP({ elementRef: ref, dependency: x });
    return <div id="box" ref={ref} data-rect={`${x},0,10,10`} />;
  }
  const box = mount(<Box />).querySelector("#box")!;
  expect(animated()).toEqual([]);

  // While the first animation is playing, the browser reports its visual
  // position (x=0) even though the new layout position is x=100.
  const cancel = vi.fn();
  animate.mockImplementationOnce(function (this: Element, keyframes: unknown) {
    this.setAttribute("data-rect", "0,0,10,10");
    return { finished: new Promise(() => {}), cancel, id: this.id, keyframes };
  });
  act(() => move(100));
  expect(animated()).toEqual([["box", "translate(-100px, 0px)"]]);
  box.setAttribute("data-rect", "100,0,10,10");
  act(() => move(140));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(animated()[1]).toEqual(["box", "translate(-40px, 0px)"]);
});

it("useFLIPAnimation uses itemSelector and accepts any id", () => {
  let swap!: () => void;
  function List() {
    const [items, setItems] = useState([{ id: 'say "a"' }, { id: "b" }]);
    const containerRef = useRef<HTMLDivElement>(null);
    const { snapshot, animate: run } = useFLIPAnimation({ items, containerRef, itemSelector: ".item" });
    swap = () => {
      snapshot();
      setItems([...items].reverse());
    };
    useLayoutEffect(run, [items, run]);
    return (
      <div ref={containerRef}>
        <i id="decoy" data-dnd-id="b" data-rect="0,900,10,10" />
        {items.map((item, y) => (
          <div key={item.id} id={item.id} className="item" data-dnd-id={item.id} data-rect={`0,${y * 50},10,10`} />
        ))}
      </div>
    );
  }
  mount(<List />);
  act(() => swap());
  expect(animated().sort()).toEqual([
    ["b", "translate(0px, 50px)"],
    ['say "a"', "translate(0px, -50px)"],
  ]);
});
