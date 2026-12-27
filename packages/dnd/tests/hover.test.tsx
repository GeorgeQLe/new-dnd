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
  mount(<Target />);
  const element = document.createElement("div");
  const event = (x: number) =>
    ({ clientX: x, clientY: 0, currentTarget: element }) as React.MouseEvent;
  act(() => hover.hoverHandlers.onMouseEnter(event(0)));
  act(() => vi.advanceTimersByTime(80));
  act(() => hover.hoverHandlers.onMouseMove(event(25)));
  act(() => vi.advanceTimersByTime(30));
  expect(hover.shouldShowPreview).toBe(false);
  act(() => vi.advanceTimersByTime(70));
  expect(hover.shouldShowPreview).toBe(true);
  act(() => hover.hoverHandlers.onMouseLeave());
  expect(hover.shouldShowPreview).toBe(false);
});
