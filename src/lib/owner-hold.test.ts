import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OWNER_HOLD_DURATION_MS, createOwnerHoldController } from "./owner-hold";

describe("createOwnerHoldController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("triggers once after a steady 4-second hold", () => {
    const onTrigger = vi.fn();
    const hold = createOwnerHoldController(onTrigger);

    hold.start({ clientX: 20, clientY: 20, pointerType: "touch" });
    vi.advanceTimersByTime(OWNER_HOLD_DURATION_MS - 10);
    expect(onTrigger).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(hold.consumeTriggered()).toBe(true);
    expect(hold.consumeTriggered()).toBe(false);
  });

  it("does not trigger if released before 4 seconds", () => {
    const onTrigger = vi.fn();
    const hold = createOwnerHoldController(onTrigger);

    hold.start({ clientX: 20, clientY: 20, pointerType: "touch" });
    vi.advanceTimersByTime(2500);
    hold.cancel();
    vi.advanceTimersByTime(3000);

    expect(onTrigger).not.toHaveBeenCalled();
    expect(hold.consumeTriggered()).toBe(false);
  });

  it("cancels if the pointer moves more than 10px while holding", () => {
    const onTrigger = vi.fn();
    const hold = createOwnerHoldController(onTrigger);

    hold.start({ clientX: 20, clientY: 20, pointerType: "touch" });
    hold.move({ clientX: 24, clientY: 24 }); // ~5.6px <= 10px, still allowed
    vi.advanceTimersByTime(2000);
    hold.move({ clientX: 35, clientY: 20 }); // 15px > 10px, cancels
    vi.advanceTimersByTime(3000);

    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("ignores non-primary mouse buttons", () => {
    const onTrigger = vi.fn();
    const hold = createOwnerHoldController(onTrigger);

    hold.start({ clientX: 20, clientY: 20, pointerType: "mouse", button: 2 });
    vi.advanceTimersByTime(OWNER_HOLD_DURATION_MS);

    expect(onTrigger).not.toHaveBeenCalled();
  });
});
