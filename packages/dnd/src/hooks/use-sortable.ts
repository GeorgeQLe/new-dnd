"use client";

import * as React from "react";
import { useDraggable } from "./use-draggable";
import { useDroppable } from "./use-droppable";
import { useDndSelector } from "../core/context";
import type { UniqueId, DragType, DropType } from "../core/types";
import { FLIP_ANIMATION_DURATION, FLIP_ANIMATION_EASING } from "../core/constants";

// ============================================================
// Types
// ============================================================
interface UseSortableConfig {
  id: UniqueId;
  type: DragType;
  index: number;
  containerId: UniqueId;
  data?: Record<string, unknown>;
  disabled?: boolean;
}

interface UseSortableReturn {
  // Combined refs
  setNodeRef: (element: HTMLElement | null) => void;
  setHandleRef: (element: HTMLElement | null) => void;

  // Draggable state
  isDragging: boolean;
  isPending: boolean;
  attributes: ReturnType<typeof useDraggable>["attributes"] & { "data-dnd-id": UniqueId };
  listeners: ReturnType<typeof useDraggable>["listeners"];
  transform: { x: number; y: number } | null;

  // Sortable-specific
  isOver: boolean;
  isSorting: boolean;
  insertPosition: "before" | "after" | null;

  // CSS transition for FLIP
  transition: string | null;
  style: React.CSSProperties;
}

// ============================================================
// Hook Implementation
// ============================================================
export function useSortable({
  id,
  type,
  index,
  containerId,
  data = {},
  disabled = false,
}: UseSortableConfig): UseSortableReturn {
  const nodeRef = React.useRef<HTMLElement | null>(null);

  // Determine the drop type based on drag type
  const dropType: DropType = type === "card" ? "list" : "board";

  // Use draggable hook with enhanced data
  const draggable = useDraggable({
    id,
    type,
    data: {
      ...data,
      index,
      containerId,
      listId: type === "card" ? containerId : undefined,
    },
    disabled,
  });

  // Use droppable for this sortable item (to detect when items are over it)
  const droppable = useDroppable({
    id: `sortable-${id}`,
    type: dropType,
    accepts: [type],
    disabled,
  });

  // Combine refs. Must stay stable: a new callback ref is detached and
  // reattached by React on every render.
  const { setNodeRef: setDraggableRef } = draggable;
  const { setNodeRef: setDroppableRef } = droppable;
  const setNodeRef = React.useCallback(
    (element: HTMLElement | null) => {
      nodeRef.current = element;
      setDraggableRef(element);
      setDroppableRef(element);
    },
    [setDraggableRef, setDroppableRef]
  );

  // Is any item of the same type being sorted?
  const isSorting = useDndSelector(
    (state) => state.status === "dragging" && state.item.type === type
  );

  // Insert indicator, set only when this item is the insert target
  const insertPosition = useDndSelector((state) =>
    state.status === "dragging" &&
    state.insertPosition?.listId === containerId &&
    state.insertPosition.index === index
      ? state.insertPosition.indicator
      : null
  );
  const isOver = insertPosition !== null;

  // FLIP transition (applied when not the dragging item but sorting is happening)
  const transition = React.useMemo(() => {
    if (isSorting && !draggable.isDragging) {
      return `transform ${FLIP_ANIMATION_DURATION}ms ${FLIP_ANIMATION_EASING}`;
    }
    return null;
  }, [isSorting, draggable.isDragging]);

  // Combined style object for consumers
  const style = React.useMemo<React.CSSProperties>(() => {
    const styles: React.CSSProperties = {};

    // Apply transform when dragging (but not if we're the dragged item since overlay handles that)
    if (draggable.transform && !draggable.isDragging) {
      styles.transform = `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)`;
    }

    // Apply transition for non-dragging items during sort
    if (transition) {
      styles.transition = transition;
    }

    // Visual feedback for dragging item - keep in place as placeholder
    if (draggable.isDragging) {
      styles.opacity = 0.3; // Low opacity placeholder
      // No transform - keep original position to maintain layout space
    }

    return styles;
  }, [draggable.transform, draggable.isDragging, transition]);

  return {
    setNodeRef,
    setHandleRef: draggable.setHandleRef,
    isDragging: draggable.isDragging,
    isPending: draggable.isPending,
    // Drop positions and FLIP find sortable elements by this attribute
    attributes: { ...draggable.attributes, "data-dnd-id": id },
    listeners: draggable.listeners,
    transform: draggable.transform,
    isOver,
    isSorting,
    insertPosition,
    transition,
    style,
  };
}
