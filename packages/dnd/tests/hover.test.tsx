import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { useHoverDetection } from "../src/hooks/use-hover-detection";
import { mount, unmountAll } from "./helpers";

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

it("restarts the preview delay when the pointer moves past the threshold", () => {
  vi.useFakeTimers();
  let hover!: ReturnType<typeof useHoverDetection>;
  function Target() {
    hover = useHoverDetection({ delay: 100, threshold: 5 });
    return <div {...hover.hoverHandlers} />;
  }
  const element = mount(<Target />).firstElementChild!;
  const send = (type: string, x: number) => {
    act(() => {
      element.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x }));
    });
  };
  send("mouseover", 0);
  act(() => vi.advanceTimersByTime(80));
  send("mousemove", 25);
  act(() => vi.advanceTimersByTime(30));
  expect(hover.shouldShowPreview).toBe(false);
  act(() => vi.advanceTimersByTime(70));
  expect(hover.shouldShowPreview).toBe(true);
  send("mouseout", 25);
  expect(hover.shouldShowPreview).toBe(false);
});
