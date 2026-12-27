"use client";

import * as React from "react";
import type {
  DragState,
  DragItem,
  DropTarget,
  DraggableRegistration,
  DroppableRegistration,
  Coordinates,
  InsertPosition,
  DndCallbacks,
  UniqueId,
  Rect,
} from "./types";
import { closestCenter, getRect, calculateInsertPosition, calculateHorizontalInsertPosition } from "./utils";
import { ACTIVATION_DELAY } from "./constants";

// ============================================================
// Context Value Interface
// ============================================================
interface DndContextValue {
  // Current drag state
  state: DragState;

  // Registration
  registerDraggable: (registration: DraggableRegistration) => void;
  unregisterDraggable: (id: UniqueId) => void;
  registerDroppable: (registration: DroppableRegistration) => void;
  unregisterDroppable: (id: UniqueId) => void;

  // Actions
  startPending: (item: DragItem, origin: Coordinates) => void;
  startDrag: () => void;
  updateDrag: (coordinates: Coordinates) => void;
  setGhostIndicator: (visible: boolean, insertionIndex?: number | null) => void;
  setListGhostIndicator: (visible: boolean, insertionIndex?: number | null) => void;
  endDrag: () => void;
  cancelDrag: () => void;

  // Overlay
  setOverlayContent: (node: React.ReactNode) => void;
  overlayContent: React.ReactNode;

  // Utilities
  getDraggable: (id: UniqueId) => DraggableRegistration | undefined;
  getDroppable: (id: UniqueId) => DroppableRegistration | undefined;
  getDropTargetAtPoint: (point: Coordinates) => DropTarget | null;
  getInsertPosition: (
    point: Coordinates,
    target: DropTarget
  ) => InsertPosition | null;
}

// ============================================================
// Reducer Actions
// ============================================================
type DndAction =
  | {
      type: "START_PENDING";
      item: DragItem;
      origin: Coordinates;
      timeoutId: number;
    }
  | { type: "START_DRAG" }
  | {
      type: "UPDATE_DRAG";
      coordinates: Coordinates;
      over: DropTarget | null;
      insertPosition: InsertPosition | null;
    }
  | {
      type: "SET_GHOST_INDICATOR";
      visible: boolean;
      insertionIndex?: number | null;
    }
  | {
      type: "SET_LIST_GHOST_INDICATOR";
      visible: boolean;
      insertionIndex?: number | null;
    }
  | { type: "END_DRAG" }
  | { type: "CANCEL_DRAG" }
  | { type: "RESET" };

function dndReducer(state: DragState, action: DndAction): DragState {
  switch (action.type) {
    case "START_PENDING":
      return {
        status: "pending",
        item: action.item,
        origin: action.origin,
        activationTimeoutId: action.timeoutId,
      };

    case "START_DRAG":
      if (state.status !== "pending") return state;
      return {
        status: "dragging",
        item: state.item,
        origin: state.origin,
        current: state.origin,
        delta: { x: 0, y: 0 },
        over: null,
        insertPosition: null,
        ghostIndicatorVisible: false,
        ghostInsertionIndex: null,
        listGhostIndicatorVisible: false,
        listGhostInsertionIndex: null,
      };

    case "UPDATE_DRAG":
      if (state.status !== "dragging") return state;
      return {
        ...state,
        current: action.coordinates,
        delta: {
          x: action.coordinates.x - state.origin.x,
          y: action.coordinates.y - state.origin.y,
        },
        over: action.over,
        insertPosition: action.insertPosition,
      };

    case "SET_GHOST_INDICATOR":
      if (state.status !== "dragging") return state;
      return {
        ...state,
        ghostIndicatorVisible: action.visible,
        ghostInsertionIndex: action.visible ? action.insertionIndex ?? null : null,
      };

    case "SET_LIST_GHOST_INDICATOR":
      if (state.status !== "dragging") return state;
      return {
        ...state,
        listGhostIndicatorVisible: action.visible,
        listGhostInsertionIndex: action.visible ? action.insertionIndex ?? null : null,
      };

    case "END_DRAG":
      if (state.status !== "dragging") return state;
      return {
        status: "ending",
        item: state.item,
        target: state.over,
        insertPosition: state.insertPosition,
      };

    case "CANCEL_DRAG":
      if (state.status === "pending") {
        window.clearTimeout(state.activationTimeoutId);
      }
      return { status: "idle" };

    case "RESET":
      return { status: "idle" };

    default:
      return state;
  }
}

// ============================================================
// Provider Props
// ============================================================
interface DndProviderProps extends DndCallbacks {
  children: React.ReactNode;
}

// ============================================================
// Context Creation
// ============================================================
type DndActions = Omit<DndContextValue, "state" | "overlayContent">;

const IDLE_STATE: DragState = { status: "idle" };

/**
 * Drag state lives outside React state so a pointer move only re-renders the
 * components whose selected slice changed, not every context consumer.
 */
interface DndStore {
  getState: () => DragState;
  dispatch: (action: DndAction) => void;
  subscribe: (listener: () => void) => () => void;
}

function createDndStore(): DndStore {
  let state: DragState = IDLE_STATE;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    dispatch: (action) => {
      const next = dndReducer(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

interface DndInternals {
  store: DndStore;
  actions: DndActions;
}

// Never changes identity while the provider callbacks are stable
const DndInternalsContext = React.createContext<DndInternals | null>(null);
const OverlayContentContext = React.createContext<React.ReactNode>(null);

export function DndProvider({
  children,
  onDragStart,
  onDragMove,
  onDragOver,
  onDragEnd,
  onDragCancel,
}: DndProviderProps) {
  const [store] = React.useState(createDndStore);
  const { dispatch } = store;
  const [overlayContent, setOverlayContent] = React.useState<React.ReactNode>(null);

  // Registrations stored in refs to avoid re-renders
  const draggables = React.useRef<Map<UniqueId, DraggableRegistration>>(
    new Map()
  );
  const droppables = React.useRef<Map<UniqueId, DroppableRegistration>>(
    new Map()
  );

  // Cache for droppable rects
  const droppableRects = React.useRef<Map<UniqueId, Rect>>(new Map());

  // Track previous over target for change detection
  const previousOver = React.useRef<DropTarget | null>(null);

  // Track pending activation timeout for cleanup
  const pendingTimeoutRef = React.useRef<number | null>(null);

  // Consumer callbacks are usually inline functions; read them through a ref so
  // the actions below stay stable across provider renders
  const callbacks = React.useRef<DndCallbacks>({});
  React.useLayoutEffect(() => {
    callbacks.current = { onDragStart, onDragMove, onDragOver, onDragEnd, onDragCancel };
  });

  // ============================================================
  // Registration Functions
  // ============================================================
  const registerDraggable = React.useCallback(
    (reg: DraggableRegistration) => {
      draggables.current.set(reg.id, reg);
    },
    []
  );

  const unregisterDraggable = React.useCallback((id: UniqueId) => {
    draggables.current.delete(id);
  }, []);

  const registerDroppable = React.useCallback(
    (reg: DroppableRegistration) => {
      droppables.current.set(reg.id, reg);
    },
    []
  );

  const unregisterDroppable = React.useCallback((id: UniqueId) => {
    droppables.current.delete(id);
    droppableRects.current.delete(id);
  }, []);

  // ============================================================
  // Getter Functions
  // ============================================================
  const getDraggable = React.useCallback(
    (id: UniqueId) => draggables.current.get(id),
    []
  );

  const getDroppable = React.useCallback(
    (id: UniqueId) => droppables.current.get(id),
    []
  );

  const getDropTargetAtPoint = React.useCallback(
    (point: Coordinates): DropTarget | null => {
      const currentState = store.getState();
      const activeItem =
        currentState.status === "dragging" || currentState.status === "pending"
          ? currentState.item
          : null;

      if (!activeItem) return null;

      // Measure only the containers that can be targets. Lists change size while
      // ghost zones open, so registration-time rects would be stale.
      droppables.current.forEach((droppable, id) => {
        if (droppable.disabled || String(id).startsWith("sortable-")) return;
        if (!droppable.accepts.includes(activeItem.type)) return;
        droppableRects.current.set(id, getRect(droppable.element));
      });
      return closestCenter(point, droppables.current, droppableRects.current, activeItem.type);
    },
    [store]
  );

  const getInsertPosition = React.useCallback(
    (point: Coordinates, target: DropTarget): InsertPosition | null => {
      const droppable = droppables.current.get(target.id);
      if (!droppable) return null;

      // Use cached sortable items getter if available (avoids querySelectorAll on every drag move)
      const items = droppable.getSortableItems
        ? droppable.getSortableItems()
        : Array.from(droppable.element.querySelectorAll("[data-dnd-id]")) as HTMLElement[];

      const currentState = store.getState();
      const activeItem = currentState.status === "dragging" ? currentState.item : null;

      let result: InsertPosition | null;
      // Use horizontal calculation for board (list reordering), vertical for lists (card reordering)
      if (target.type === "board") {
        result = calculateHorizontalInsertPosition(
          point,
          target.id,
          items,
          activeItem?.id ?? ""
        );
      } else {
        result = calculateInsertPosition(
          point,
          target.id,
          items,
          activeItem?.id ?? "",
          currentState
        );
      }

      return result;
    },
    [store]
  );

  // ============================================================
  // Action Functions
  // ============================================================
  const startPending = React.useCallback(
    (item: DragItem, origin: Coordinates) => {
      // Clear any existing pending timeout
      if (pendingTimeoutRef.current !== null) {
        window.clearTimeout(pendingTimeoutRef.current);
      }

      const timeoutId = window.setTimeout(() => {
        dispatch({ type: "START_DRAG" });
        callbacks.current.onDragStart?.(item);
        pendingTimeoutRef.current = null;
      }, ACTIVATION_DELAY);

      pendingTimeoutRef.current = timeoutId;
      dispatch({ type: "START_PENDING", item, origin, timeoutId });
    },
    [dispatch, store]
  );

  const startDrag = React.useCallback(() => {
    const currentState = store.getState();
    // The delay timer must not fire onDragStart a second time
    if (pendingTimeoutRef.current !== null) {
      window.clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }
    dispatch({ type: "START_DRAG" });
    if (currentState.status === "pending") {
      callbacks.current.onDragStart?.(currentState.item);
    }
  }, [dispatch, store]);

  const updateDrag = React.useCallback(
    (coordinates: Coordinates) => {
      const currentState = store.getState();
      if (currentState.status !== "dragging") return;

      const over = getDropTargetAtPoint(coordinates);
      const insertPosition = over
        ? getInsertPosition(coordinates, over)
        : null;

      dispatch({ type: "UPDATE_DRAG", coordinates, over, insertPosition });

      callbacks.current.onDragMove?.(currentState.item, coordinates, over);

      // Check if over target changed
      const overChanged =
        over?.id !== previousOver.current?.id ||
        insertPosition?.index !== currentState.insertPosition?.index;

      if (overChanged) {
        callbacks.current.onDragOver?.(currentState.item, over, insertPosition);
        previousOver.current = over;
      }
    },
    [dispatch, store, getDropTargetAtPoint, getInsertPosition]
  );

  const setGhostIndicator = React.useCallback(
    (visible: boolean, insertionIndex?: number | null) => {
      dispatch({
        type: "SET_GHOST_INDICATOR",
        visible,
        insertionIndex: insertionIndex ?? null
      });
    },
    [dispatch]
  );

  const setListGhostIndicator = React.useCallback(
    (visible: boolean, insertionIndex?: number | null) => {
      dispatch({
        type: "SET_LIST_GHOST_INDICATOR",
        visible,
        insertionIndex: insertionIndex ?? null
      });
    },
    [dispatch]
  );

  const endDrag = React.useCallback(() => {
    const currentState = store.getState();
    if (currentState.status !== "dragging") return;

    dispatch({ type: "END_DRAG" });
    callbacks.current.onDragEnd?.(currentState.item, currentState.over, currentState.insertPosition);

    // Reset after a frame to allow ending state to be read
    requestAnimationFrame(() => {
      dispatch({ type: "RESET" });
      setOverlayContent(null);
      previousOver.current = null;
    });
  }, [dispatch, store]);

  const cancelDrag = React.useCallback(() => {
    const currentState = store.getState();
    if (currentState.status !== "idle" && currentState.status !== "ending") {
      const item = currentState.item;
      dispatch({ type: "CANCEL_DRAG" });
      callbacks.current.onDragCancel?.(item);
      setOverlayContent(null);
      previousOver.current = null;
    }
  }, [dispatch, store]);

  // ============================================================
  // Cleanup pending timeout on unmount
  // ============================================================
  React.useEffect(() => {
    return () => {
      if (pendingTimeoutRef.current !== null) {
        window.clearTimeout(pendingTimeoutRef.current);
      }
    };
  }, []);

  // ============================================================
  // Context Value
  // ============================================================
  const internals = React.useMemo<DndInternals>(
    () => ({
      store,
      actions: {
        registerDraggable,
        unregisterDraggable,
        registerDroppable,
        unregisterDroppable,
        startPending,
        startDrag,
        updateDrag,
        setGhostIndicator,
        setListGhostIndicator,
        endDrag,
        cancelDrag,
        setOverlayContent,
        getDraggable,
        getDroppable,
        getDropTargetAtPoint,
        getInsertPosition,
      },
    }),
    [
      store,
      registerDraggable,
      unregisterDraggable,
      registerDroppable,
      unregisterDroppable,
      startPending,
      startDrag,
      updateDrag,
      setGhostIndicator,
      setListGhostIndicator,
      endDrag,
      cancelDrag,
      getDraggable,
      getDroppable,
      getDropTargetAtPoint,
      getInsertPosition,
    ]
  );

  return (
    <DndInternalsContext.Provider value={internals}>
      <OverlayContentContext.Provider value={overlayContent}>
        {children}
        {/* Screen reader instructions for drag and drop */}
        <div
          id="dnd-instructions"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          Press Space or Enter to pick up. Use arrow keys to move. Press Space to drop, Escape to cancel.
        </div>
      </OverlayContentContext.Provider>
    </DndInternalsContext.Provider>
  );
}

// ============================================================
// Hook to access context
// ============================================================
function useDndInternals(): DndInternals {
  const internals = React.useContext(DndInternalsContext);
  if (!internals) {
    throw new Error("kanban-dnd hooks must be used within a DndProvider");
  }
  return internals;
}

/** Stable drag actions. Never causes a re-render. */
export function useDndActions(): DndActions {
  return useDndInternals().actions;
}

/**
 * Subscribe to one slice of drag state. The selector must return a primitive or
 * a reference that is stable between updates.
 */
export function useDndSelector<T>(selector: (state: DragState) => T): T {
  const { store } = useDndInternals();
  return React.useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(IDLE_STATE)
  );
}

const selectState = (state: DragState) => state;

/** Full drag state. Re-renders on every pointer move; prefer useDndSelector. */
export function useDndContext(): DndContextValue {
  const { actions } = useDndInternals();
  const state = useDndSelector(selectState);
  const overlayContent = React.useContext(OverlayContentContext);
  return React.useMemo(
    () => ({ ...actions, state, overlayContent }),
    [actions, state, overlayContent]
  );
}

// ============================================================
// Hook to check if currently dragging (for conditional rendering)
// ============================================================
export function useIsDragging(): boolean {
  return useDndSelector((state) => state.status === "dragging");
}

// ============================================================
// Hook to get the active drag item
// ============================================================
export function useActiveDragItem(): DragItem | null {
  return useDndSelector((state) =>
    state.status === "dragging" || state.status === "pending" ? state.item : null
  );
}
