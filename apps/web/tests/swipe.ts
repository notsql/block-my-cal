import { fireEvent } from "@testing-library/react";

const START = { x: 200, y: 400 };

const fingerAt = (target: Element, x: number, y: number) => ({
  identifier: 0,
  target,
  clientX: START.x + x,
  clientY: START.y + y,
});

export const touchDown = (target: Element): void => {
  const finger = fingerAt(target, 0, 0);

  fireEvent.touchStart(target, { touches: [finger], changedTouches: [finger] });
};

// Lifts the finger `x` across and `y` down from where it landed; negative is left and up.
export const touchUp = (target: Element, x: number, y = 0): void => {
  const finger = fingerAt(target, x, y);

  fireEvent.touchMove(target, { touches: [finger], changedTouches: [finger] });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [finger] });
};

export const swipe = (target: Element, x: number, y = 0): void => {
  touchDown(target);
  touchUp(target, x, y);
};

// On a cell, the browser takes a sideways swipe over from the page with pointercancel.
export const swipeCell = (
  cell: Element,
  x: number,
  whileSwiping?: () => void
): void => {
  fireEvent.pointerDown(cell, { button: 0, pointerType: "touch" });
  touchDown(cell);
  fireEvent.pointerCancel(window, { pointerType: "touch" });
  whileSwiping?.();
  touchUp(cell, x);
};

export const swipeWithTwoFingers = (target: Element, x: number): void => {
  const first = fingerAt(target, 0, 0);
  const second = { ...fingerAt(target, 60, 0), identifier: 1 };
  const firstMoved = fingerAt(target, x, 0);
  const secondMoved = { ...fingerAt(target, 60 + x, 0), identifier: 1 };

  fireEvent.touchStart(target, { touches: [first], changedTouches: [first] });
  fireEvent.touchStart(target, {
    touches: [first, second],
    changedTouches: [second],
  });
  fireEvent.touchMove(target, {
    touches: [firstMoved, secondMoved],
    changedTouches: [firstMoved, secondMoved],
  });
  fireEvent.touchEnd(target, {
    touches: [firstMoved],
    changedTouches: [secondMoved],
  });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [firstMoved] });
};

export const cancelledSwipe = (target: Element, x: number): void => {
  const finger = fingerAt(target, x, 0);

  touchDown(target);
  fireEvent.touchMove(target, { touches: [finger], changedTouches: [finger] });
  fireEvent.touchCancel(target, { touches: [], changedTouches: [finger] });
};

const LAYOUT_KEYS = [
  "clientWidth",
  "scrollLeft",
  "scrollTo",
  "scrollWidth",
] as const;

// jsdom has no layout. This makes every element `width` wide and lets it scroll sideways,
// as far as `contentWidth` allows when given.
export const fakeSidewaysScroll = (
  initialWidth: number,
  contentWidth?: number
) => {
  const lefts = new WeakMap<object, number>();
  let width = initialWidth;
  const furthest = (left: number): number =>
    contentWidth === undefined
      ? left
      : Math.min(Math.max(left, 0), contentWidth - width);
  const originals = LAYOUT_KEYS.map(
    (key) =>
      [key, Object.getOwnPropertyDescriptor(Element.prototype, key)] as const
  );

  Object.defineProperties(
    Element.prototype,
    Object.getOwnPropertyDescriptors({
      get clientWidth(): number {
        return width;
      },
      get scrollLeft(): number {
        return lefts.get(this) ?? 0;
      },
      set scrollLeft(left: number) {
        lefts.set(this, furthest(left));
      },
      scrollTo(options: ScrollToOptions): void {
        lefts.set(this, furthest(options.left ?? 0));
      },
      get scrollWidth(): number {
        return contentWidth ?? 0;
      },
    })
  );

  return {
    restore: () => {
      for (const [key, original] of originals) {
        Reflect.deleteProperty(Element.prototype, key);

        if (original !== undefined) {
          Object.defineProperty(Element.prototype, key, original);
        }
      }
    },
    setWidth: (next: number) => {
      width = next;
    },
  };
};

export const scrollSideways = (scroller: Element, left: number): void => {
  scroller.scrollLeft = left;
  fireEvent.scroll(scroller);
};

// Scrolls with a finger on the grid, not far enough across to count as a swipe.
export const scrollByFinger = (scroller: Element, left: number): void => {
  touchDown(scroller);
  scrollSideways(scroller, left);
  touchUp(scroller, 0);
};

export const comeToRest = (scroller: Element): void => {
  fireEvent(scroller, new Event("scrollend"));
};

// Slides a paged scroller on by whole pages, or back when negative, until it rests there.
export const slidePages = (scroller: Element, pages: number): void => {
  const from = scroller.scrollLeft;
  const distance = pages * scroller.clientWidth;

  scrollSideways(scroller, from + distance / 2);
  scrollSideways(scroller, from + distance);
  comeToRest(scroller);
};
