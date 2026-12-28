import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import type { Range } from "@/components/timetable/ranges";

import { stubPhone } from "../../stub-phone";
import { touchDown, touchUp } from "../../swipe";

const WED = "2027-01-20";
const THU = "2027-01-21";
const START = "Change start time";
const END = "Change end time";
const TOUCH = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: "touch",
};

// Asia/Singapore runs 8 hours ahead of UTC all year.
const range = (day: string, from: string, to: string): Range => ({
  startsAt: new Date(`${day}T${from}:00+08:00`),
  endsAt: new Date(`${day}T${to}:00+08:00`),
});

const LATER = range(WED, "12:00", "12:30");
const TEN_TO_ELEVEN = range(WED, "10:00", "11:00");

const onNextDays = vi.fn();

// Half hours from 09:00 to 12:30, keeping each change as the screens that use it do.
const Grid = ({
  days,
  offered,
  onChange,
  start,
}: {
  days: string[];
  offered?: Range[];
  onChange: (blocks: Range[]) => void;
  start: Range[];
}) => {
  const [blocks, setBlocks] = useState(start);

  const change = (next: Range[]) => {
    onChange(next);
    setBlocks(next);
  };

  return (
    <>
      <button onClick={() => setBlocks([])} type="button">
        Discard
      </button>
      <AvailabilityGrid
        blocks={blocks}
        cell={30}
        days={days}
        label="Your availability"
        offered={offered}
        onChange={change}
        onNextDays={onNextDays}
        rows={[540, 570, 600, 630, 660, 690, 720]}
        timeZone="Asia/Singapore"
      />
    </>
  );
};

const renderGrid = (start: Range[] = [], offered?: Range[]) => {
  const onChange = vi.fn();
  const gridOf = (days: string[]) => (
    <Grid days={days} offered={offered} onChange={onChange} start={start} />
  );
  const { rerender } = render(gridOf([WED, THU]));

  return {
    onChange,
    showDays: (days: string[]) => rerender(gridOf(days)),
  };
};

const cell = (time: string, day = "Wed 20/01") =>
  screen.getByRole("button", { name: `${day}, ${time}` });

const handles = () => [
  ...screen.queryAllByRole("button", { name: START }),
  ...screen.queryAllByRole("button", { name: END }),
];

// jsdom has no layout, so it is told what is under the finger.
const putUnderFinger = (target: Element) => {
  vi.spyOn(document, "elementFromPoint").mockReturnValue(target);
};

// Every event a browser sends for a tap.
const tap = (target: Element) => {
  putUnderFinger(target);
  fireEvent.pointerDown(target, TOUCH);
  touchDown(target);
  fireEvent.pointerUp(target, TOUCH);
  touchUp(target, 0);
  fireEvent.click(target, { detail: 1 });
};

const dragTo = (handle: string, target: Element) => {
  fireEvent.pointerDown(screen.getByRole("button", { name: handle }), TOUCH);
  putUnderFinger(target);
  fireEvent.pointerMove(window, { ...TOUCH, clientX: 5, clientY: 90 });
};

const release = () => {
  fireEvent.pointerUp(window, { ...TOUCH, clientX: 5, clientY: 90 });
};

describe("AvailabilityGrid by touch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    onNextDays.mockReset();
  });

  it("marks one cell with a tap and selects it, and clears it with another", () => {
    const { onChange } = renderGrid();
    expect(handles()).toHaveLength(0);

    tap(cell("10:00 to 10:30"));

    expect(onChange.mock.calls).toEqual([[[range(WED, "10:00", "10:30")]]]);
    expect(handles()).toHaveLength(2);

    tap(cell("10:00 to 10:30"));

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(handles()).toHaveLength(0);
  });

  it("selects the whole block a newly marked cell joins", () => {
    const { onChange } = renderGrid([TEN_TO_ELEVEN]);

    tap(cell("11:00 to 11:30"));
    expect(onChange).toHaveBeenLastCalledWith([range(WED, "10:00", "11:30")]);

    tap(cell("10:00 to 10:30"));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("selects a marked block before clearing it, one block at a time", () => {
    const other = range(THU, "10:00", "11:00");
    const { onChange } = renderGrid([TEN_TO_ELEVEN, LATER, other]);

    tap(cell("12:00 to 12:30"));
    tap(cell("10:00 to 10:30"));

    expect(onChange).not.toHaveBeenCalled();
    expect(handles()).toHaveLength(2);

    tap(cell("10:30 to 11:00"));

    expect(onChange.mock.calls).toEqual([[[LATER, other]]]);
    expect(handles()).toHaveLength(0);
  });

  it("paints nothing when a finger is dragged from a cell", () => {
    const { onChange } = renderGrid();
    const from = cell("09:00 to 09:30");

    fireEvent.pointerDown(from, { ...TOUCH, clientX: 5, clientY: 5 });
    putUnderFinger(cell("10:00 to 10:30"));
    fireEvent.pointerMove(from, { ...TOUCH, clientX: 5, clientY: 90 });
    fireEvent.pointerUp(from, { ...TOUCH, clientX: 5, clientY: 90 });
    fireEvent.click(from, { detail: 1 });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(handles()).toHaveLength(0);
  });

  // The finger wanders over the next day throughout, and only its row counts.
  it.each([
    {
      does: "grows from the start",
      handle: START,
      over: "09:00 to 09:30",
      result: [range(WED, "09:00", "11:00"), LATER],
    },
    {
      does: "shrinks from the start",
      handle: START,
      over: "10:30 to 11:00",
      result: [range(WED, "10:30", "11:00"), LATER],
    },
    {
      does: "keeps one cell when the start is dragged past the end",
      handle: START,
      over: "11:30 to 12:00",
      result: [range(WED, "10:30", "11:00"), LATER],
    },
    {
      does: "grows from the end",
      handle: END,
      over: "11:00 to 11:30",
      result: [range(WED, "10:00", "11:30"), LATER],
    },
    {
      does: "keeps one cell when the end is dragged past the start",
      handle: END,
      over: "09:00 to 09:30",
      result: [range(WED, "10:00", "10:30"), LATER],
    },
    {
      does: "joins the block it grows over",
      handle: END,
      over: "12:00 to 12:30",
      result: [range(WED, "10:00", "12:30")],
    },
  ])("$does with a handle", ({ handle, over, result }) => {
    const { onChange } = renderGrid([TEN_TO_ELEVEN, LATER]);
    tap(cell("10:00 to 10:30"));

    dragTo(handle, cell(over, "Thu 21/01"));
    expect(onChange).not.toHaveBeenCalled();
    release();

    expect(onChange.mock.calls).toEqual([[result]]);
    expect(handles()).toHaveLength(2);
  });

  it("shows the new length during a drag, and drops it when cancelled", () => {
    const { onChange } = renderGrid([TEN_TO_ELEVEN]);
    tap(cell("10:00 to 10:30"));
    const next = cell("11:00 to 11:30");

    dragTo(END, next);
    expect(next.getAttribute("aria-pressed")).toBe("true");
    fireEvent.pointerCancel(window, TOUCH);

    expect(next.getAttribute("aria-pressed")).toBe("false");
    release();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("changes no days when a handle is dragged sideways", () => {
    stubPhone();
    renderGrid([TEN_TO_ELEVEN]);
    tap(cell("10:00 to 10:30"));
    const handle = screen.getByRole("button", { name: END });

    touchDown(handle);
    touchUp(handle, -120);
    expect(onNextDays).not.toHaveBeenCalled();

    // The same swipe on a cell does.
    const from = cell("09:00 to 09:30");
    touchDown(from);
    touchUp(from, -120);
    expect(onNextDays).toHaveBeenCalledOnce();
  });

  it("marks only times on offer", () => {
    const offered = [range(WED, "09:00", "09:30"), TEN_TO_ELEVEN];
    const { onChange } = renderGrid([], offered);

    tap(cell("09:30 to 10:00"));
    expect(onChange).not.toHaveBeenCalled();
    expect(handles()).toHaveLength(0);

    tap(cell("09:00 to 09:30"));
    dragTo(END, cell("11:00 to 11:30"));
    release();

    expect(onChange.mock.calls).toEqual([[[offered[0]]], [offered]]);
  });

  it("drops the selection when the days change or the block goes", () => {
    const { showDays } = renderGrid([TEN_TO_ELEVEN]);
    tap(cell("10:00 to 10:30"));
    expect(handles()).toHaveLength(2);

    showDays(["2027-01-22", "2027-01-23"]);
    expect(handles()).toHaveLength(0);
    showDays([WED, THU]);
    expect(handles()).toHaveLength(0);

    tap(cell("10:00 to 10:30"));
    expect(handles()).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(handles()).toHaveLength(0);
  });
});
