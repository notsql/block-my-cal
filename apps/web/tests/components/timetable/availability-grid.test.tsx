import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import type { Range } from "@/components/timetable/ranges";

// Asia/Singapore runs 8 hours ahead of UTC all year.
const at = (day: string, time: string) => new Date(`${day}T${time}:00+08:00`);
const range = (day: string, from: string, to: string): Range => ({
  startsAt: at(day, from),
  endsAt: at(day, to),
});

const renderGrid = (blocks: Range[] = [], offered?: Range[]) => {
  const onChange = vi.fn();

  render(
    <AvailabilityGrid
      blocks={blocks}
      cell={30}
      days={["2027-01-20", "2027-01-21"]}
      label="Your availability"
      offered={offered}
      onChange={onChange}
      rows={[540, 570, 600]}
      timeZone="Asia/Singapore"
    />
  );

  return onChange;
};

const cell = (name: string) => screen.getByRole("button", { name });

describe("AvailabilityGrid", () => {
  it("shows each day and time, with saved time filled in", () => {
    renderGrid([range("2027-01-20", "09:00", "09:30")]);

    screen.getByRole("table", { name: "Your availability" });
    screen.getByRole("columnheader", { name: "Wed 20/01" });
    screen.getByRole("rowheader", { name: "09:30" });
    expect(cell("Wed 20/01, 09:00 to 09:30").getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(cell("Thu 21/01, 09:00 to 09:30").getAttribute("aria-pressed")).toBe(
      "false"
    );
  });

  it("marks a cell free when pressed from the keyboard", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "09:30")]);

    fireEvent.click(cell("Wed 20/01, 09:30 to 10:00"));

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "10:00"),
    ]);
  });

  it("clears a free cell when pressed again", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "10:00")]);

    fireEvent.click(cell("Wed 20/01, 09:00 to 09:30"));

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:30", "10:00"),
    ]);
  });

  it("fills every cell in the box dragged across", () => {
    const onChange = renderGrid();

    fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerEnter(cell("Thu 21/01, 10:00 to 10:30"), {
      pointerType: "mouse",
    });
    fireEvent.pointerUp(window);

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "10:30"),
      range("2027-01-21", "09:00", "10:30"),
    ]);
  });

  it("clears the box when the drag starts on a free cell", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "10:30")]);

    fireEvent.pointerDown(cell("Wed 20/01, 09:30 to 10:00"), {
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
      pointerType: "mouse",
    });
    fireEvent.pointerUp(window);

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "09:30"),
    ]);
  });

  it("moves between cells with the arrow keys", () => {
    renderGrid();

    const first = cell("Wed 20/01, 09:00 to 09:30");
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cell("Wed 20/01, 09:30 to 10:00"));

    fireEvent.keyDown(document.activeElement ?? first, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell("Thu 21/01, 09:30 to 10:00"));
  });

  describe("when picking from offered times", () => {
    const offered = [
      range("2027-01-20", "09:00", "09:30"),
      range("2027-01-20", "10:00", "10:30"),
    ];

    it("leaves times not on offer alone", () => {
      const onChange = renderGrid([], offered);

      fireEvent.click(cell("Wed 20/01, 09:30 to 10:00"));
      fireEvent.click(cell("Thu 21/01, 09:00 to 09:30"));

      expect(onChange).not.toHaveBeenCalled();
    });

    it("picks only offered times in the box dragged across", () => {
      const onChange = renderGrid([], offered);

      fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
        button: 0,
        pointerType: "mouse",
      });
      fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
        pointerType: "mouse",
      });
      fireEvent.pointerUp(window);

      expect(onChange).toHaveBeenCalledWith(offered);
    });

    it("picks a whole day from its heading", () => {
      const onChange = renderGrid([], offered);

      fireEvent.click(
        screen.getByRole("button", { name: "Wed 20/01, pick all" })
      );

      expect(onChange).toHaveBeenCalledWith(offered);
    });

    it("clears a day whose offered times are all picked", () => {
      const onChange = renderGrid(offered, offered);

      fireEvent.click(screen.getByRole("button", { name: "Wed 20/01, clear" }));

      expect(onChange).toHaveBeenCalledWith([]);
    });
  });
});
