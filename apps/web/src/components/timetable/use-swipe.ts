import type { TouchEvent } from "react";
import { useRef } from "react";

import { headsSideways } from "./sideways";

const SWIPE_PX = 50;

interface Swipeable {
  left: boolean;
  right: boolean;
}

interface Track {
  allowed: Swipeable;
  // Settled by how the finger set off, so a drag down that wanders sideways is no swipe.
  sideways?: boolean;
  x: number;
  y: number;
}

// One finger swiped sideways. `swipeable` says which ways count, asked as the finger lands.
export const useSwipe = ({
  onLeft,
  onRight,
  swipeable,
}: {
  onLeft?: () => void;
  onRight?: () => void;
  swipeable: () => Swipeable;
}) => {
  const track = useRef<Track | null>(null);

  const forget = () => {
    track.current = null;
  };

  const onTouchStart = (event: TouchEvent) => {
    const [touch] = Array.from(event.touches);

    // React also sends touches on popovers opened from inside, which sit elsewhere on the page.
    const isInside =
      event.target instanceof Node &&
      event.currentTarget.contains(event.target);

    if (event.touches.length > 1 || touch === undefined || !isInside) {
      forget();
      return;
    }

    track.current = {
      allowed: swipeable(),
      x: touch.clientX,
      y: touch.clientY,
    };
  };

  const onTouchMove = (event: TouchEvent) => {
    const [touch] = Array.from(event.touches);

    if (track.current === null || touch === undefined) {
      return;
    }

    track.current.sideways ??= headsSideways(
      touch.clientX - track.current.x,
      touch.clientY - track.current.y
    );
  };

  const onTouchEnd = (event: TouchEvent) => {
    const [touch] = Array.from(event.changedTouches);
    const from = track.current;
    forget();

    if (from === null || touch === undefined || from.sideways === false) {
      return;
    }

    const x = touch.clientX - from.x;
    const y = touch.clientY - from.y;

    if (Math.abs(x) < SWIPE_PX || Math.abs(x) <= Math.abs(y)) {
      return;
    }

    if (x < 0 && from.allowed.left) {
      onLeft?.();
    }

    if (x > 0 && from.allowed.right) {
      onRight?.();
    }
  };

  return { onTouchCancel: forget, onTouchEnd, onTouchMove, onTouchStart };
};
