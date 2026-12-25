export const OWNER_HOLD_DURATION_MS = 4000;
export const OWNER_HOLD_MOVE_TOLERANCE_PX = 10;

export type PointerPoint = {
  clientX: number;
  clientY: number;
  pointerType?: string;
  button?: number;
};

/**
 * Pure controller for a silent steady press-and-hold gesture.
 * Cancels immediately if the pointer moves past the tolerance or releases early.
 */
export function createOwnerHoldController(
  onTrigger: () => void,
  durationMs = OWNER_HOLD_DURATION_MS,
  tolerancePx = OWNER_HOLD_MOVE_TOLERANCE_PX,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin: { x: number; y: number } | null = null;
  let triggered = false;

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    origin = null;
  };

  return {
    start(point: PointerPoint) {
      if (point.pointerType === "mouse" && point.button !== undefined && point.button !== 0) return;
      cancel();
      triggered = false;
      origin = { x: point.clientX, y: point.clientY };
      timer = setTimeout(() => {
        timer = null;
        origin = null;
        triggered = true;
        onTrigger();
      }, durationMs);
    },
    move(point: PointerPoint) {
      if (!origin || timer === null) return;
      const dx = point.clientX - origin.x;
      const dy = point.clientY - origin.y;
      if (Math.hypot(dx, dy) > tolerancePx) {
        cancel();
      }
    },
    cancel,
    consumeTriggered(): boolean {
      const wasTriggered = triggered;
      triggered = false;
      return wasTriggered;
    },
    dispose() {
      cancel();
      triggered = false;
    },
  };
}
