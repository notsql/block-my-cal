import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

const DURATION_MS = 240;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

// Grows and shrinks to fit what it holds, rather than jumping to its new height.
export const SmoothHeight = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      outer.current === null ||
      inner.current === null ||
      typeof ResizeObserver === "undefined"
    ) {
      return;
    }

    const box = outer.current;
    let animation: Animation | undefined;
    let settled: number | undefined;

    const observer = new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize[0]?.blockSize;

      if (height === undefined || height === settled) {
        return;
      }

      // Part way through the last change, it goes on from there.
      const from =
        animation?.playState === "running" ? box.offsetHeight : settled;
      settled = height;
      animation?.cancel();

      if (from === undefined || prefersReducedMotion()) {
        return;
      }

      animation = box.animate(
        [
          { height: `${from}px`, overflowY: "clip" },
          { height: `${height}px`, overflowY: "clip" },
        ],
        { duration: DURATION_MS, easing: EASING }
      );
    });
    observer.observe(inner.current);

    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, []);

  return (
    <div className="min-w-0" ref={outer}>
      <div className={className} ref={inner}>
        {children}
      </div>
    </div>
  );
};
