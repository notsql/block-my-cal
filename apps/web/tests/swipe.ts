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
export const swipeCell = (cell: Element, x: number): void => {
  fireEvent.pointerDown(cell, { button: 0, pointerType: "touch" });
  touchDown(cell);
  fireEvent.pointerCancel(window, { pointerType: "touch" });
  touchUp(cell, x);
};

const LAYOUT_KEYS = [
  "clientWidth",
  "scrollLeft",
  "scrollTo",
  "scrollWidth",
] as const;

const TIME_WIDTH = 40;

// How wide a phone draws each day of a timetable in a scroller this wide: two days fill what the
// times leave.
export const dayWidth = (width: number): number =>
  Math.max((width - TIME_WIDTH) / 2, 0);

// A timetable is as wide as its columns make it, and anything else is a row of whole pages.
const contentWidthOf = (scroller: Element, width: number): number => {
  const table = [...scroller.children].find(
    (child) => child instanceof HTMLTableElement
  );

  if (table === undefined) {
    return Math.max(scroller.children.length, 1) * width;
  }

  const days = (table.rows[0]?.cells.length ?? 1) - 1;

  return TIME_WIDTH + days * dayWidth(width);
};

interface Glide {
  behavior: ScrollBehavior | undefined;
  // Where the scroller was when told to go.
  from: number;
  left: number;
}

// jsdom has no layout. This makes every element `width` wide and lets it scroll sideways as far as
// what is in it allows. `scrollTo` arrives at once, without the events a browser sends on the way:
// `finishGlide` sends those.
export const fakeSidewaysScroll = (initialWidth: number) => {
  const lefts = new WeakMap<object, number>();
  const glides = new WeakMap<object, Glide[]>();
  let width = initialWidth;
  const within = (scroller: Element, left: number): number =>
    Math.min(
      Math.max(left, 0),
      Math.max(contentWidthOf(scroller, width) - width, 0)
    );
  const originals = LAYOUT_KEYS.map(
    (key) =>
      [key, Object.getOwnPropertyDescriptor(Element.prototype, key)] as const
  );
  const scrollEnd = Object.getOwnPropertyDescriptor(window, "onscrollend");

  const setScrollEndSupport = (supported: boolean) => {
    Reflect.deleteProperty(window, "onscrollend");

    if (supported) {
      Object.defineProperty(window, "onscrollend", {
        configurable: true,
        value: null,
        writable: true,
      });
    }
  };

  setScrollEndSupport(true);
  Object.defineProperties(
    Element.prototype,
    Object.getOwnPropertyDescriptors({
      get clientWidth(): number {
        return width;
      },
      get scrollLeft(): number {
        return within(this as unknown as Element, lefts.get(this) ?? 0);
      },
      set scrollLeft(left: number) {
        lefts.set(this, within(this as unknown as Element, left));
      },
      scrollTo({ behavior, left = 0 }: ScrollToOptions): void {
        const glide = { behavior, from: this.scrollLeft, left };

        glides.set(this, [...(glides.get(this) ?? []), glide]);
        this.scrollLeft = left;
      },
      get scrollWidth(): number {
        return contentWidthOf(this as unknown as Element, width);
      },
    })
  );

  return {
    // Every `scrollTo` a scroller was given, in order.
    glidesOf: (scroller: Element): Glide[] => glides.get(scroller) ?? [],
    restore: () => {
      for (const [key, original] of originals) {
        Reflect.deleteProperty(Element.prototype, key);

        if (original !== undefined) {
          Object.defineProperty(Element.prototype, key, original);
        }
      }

      Reflect.deleteProperty(window, "onscrollend");

      if (scrollEnd !== undefined) {
        Object.defineProperty(window, "onscrollend", scrollEnd);
      }
    },
    setScrollEndSupport,
    setWidth: (next: number) => {
      width = next;
    },
  };
};

export const scrollSideways = (scroller: Element, left: number): void => {
  scroller.scrollLeft = left;
  fireEvent.scroll(scroller);
};

export const comeToRest = (scroller: Element): void => {
  fireEvent(scroller, new Event("scrollend"));
};

// Scrolls there and stops.
export const scrollToRest = (scroller: Element, left: number): void => {
  scrollSideways(scroller, left);
  comeToRest(scroller);
};

// The events a browser sends as a scroller arrives where it was last put.
export const finishGlide = (scroller: Element): void => {
  scrollToRest(scroller, scroller.scrollLeft);
};

// Slides a paged scroller on by whole pages, or back when negative, until it rests there.
export const slidePages = (scroller: Element, pages: number): void => {
  const from = scroller.scrollLeft;
  const distance = pages * scroller.clientWidth;

  scrollSideways(scroller, from + distance / 2);
  scrollSideways(scroller, from + distance);
  comeToRest(scroller);
};
