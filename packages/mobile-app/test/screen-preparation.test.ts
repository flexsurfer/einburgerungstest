import { afterEach, describe, expect, it, vi } from "vitest";
import { schedulePreparation } from "../src/hooks/usePreparedScreens";

function setup() {
  const frame = vi.fn((_callback: () => void) => 11);
  const idle = vi.fn((_callback: () => void) => 12);
  const cancelFrame = vi.fn();
  const cancelIdle = vi.fn();
  vi.stubGlobal("requestAnimationFrame", frame);
  vi.stubGlobal("cancelAnimationFrame", cancelFrame);
  vi.stubGlobal("requestIdleCallback", idle);
  vi.stubGlobal("cancelIdleCallback", cancelIdle);
  const prepare = vi.fn();
  const cancel = schedulePreparation(prepare);
  return { frame, idle, cancelFrame, cancelIdle, prepare, cancel };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preparing offscreen views", () => {
  it("waits for a frame and an idle opportunity before mounting", () => {
    const { frame, idle, prepare } = setup();
    expect(idle).not.toHaveBeenCalled();
    frame.mock.calls[0][0]();
    expect(prepare).not.toHaveBeenCalled();
    idle.mock.calls[0][0]();
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("cancels the frame when leaving home immediately", () => {
    const { cancel, cancelFrame, cancelIdle } = setup();
    cancel();
    expect(cancelFrame).toHaveBeenCalledWith(11);
    expect(cancelIdle).not.toHaveBeenCalled();
  });

  it("cancels pending idle work on navigation or unmount", () => {
    const { frame, cancel, cancelIdle } = setup();
    frame.mock.calls[0][0]();
    cancel();
    expect(cancelIdle).toHaveBeenCalledWith(12);
  });
});
