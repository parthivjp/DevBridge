"use client";

import { useEffect, useRef, useState } from "react";

export function useThrottle<T>(value: T, delayMs = 150): T {
  const [throttled, setThrottled] = useState(value);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      setThrottled(value);
      timeout.current = null;
    }, delayMs);
  }, [value, delayMs]);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  return throttled;
}
