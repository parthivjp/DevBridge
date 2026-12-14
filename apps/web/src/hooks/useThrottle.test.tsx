import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useThrottle } from "./useThrottle";

describe("useThrottle", () => {
  it("delays an updated value", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 150),
      { initialProps: { value: "first" } }
    );
    rerender({ value: "second" });
    expect(result.current).toBe("first");
    act(() => vi.advanceTimersByTime(150));
    expect(result.current).toBe("second");
    vi.useRealTimers();
  });
});
