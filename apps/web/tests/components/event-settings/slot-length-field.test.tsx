import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { FormEvent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SlotLengthField } from "@/components/event-settings/slot-length-field";
import { useAppForm } from "@/components/form/use-app-form";

import { pressEnter } from "../../press-enter";

const submitted = vi.fn();

const selectLength = (state: { values: { slotMinutes: number } }): number =>
  state.values.slotMinutes;

const LengthForm = ({ slotMinutes }: { slotMinutes: number }) => {
  const form = useAppForm({
    defaultValues: { slotMinutes },
    onSubmit: ({ value }) => {
      submitted(value);
    },
  });
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <form.AppField name="slotMinutes">
          {() => <SlotLengthField />}
        </form.AppField>
        <form.Subscribe selector={selectLength}>
          {(length) => <output>{length}</output>}
        </form.Subscribe>
        <form.SubmitButton label="Save" pendingLabel="Saving…" />
      </form.AppForm>
    </form>
  );
};

const minutesBox = () =>
  screen.getByRole<HTMLInputElement>("spinbutton", {
    name: "Minutes per interview",
  });

// The length the form holds, whatever the box shows.
const formLength = () => screen.getByRole("status").textContent;

const type = (value: string) => {
  fireEvent.change(minutesBox(), { target: { value } });
};

const pick = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const showOther = (slotMinutes = 30) => {
  render(<LengthForm slotMinutes={slotMinutes} />);
  pick("Other");
};

const ROUNDED = [
  ["47", "45"],
  ["48", "50"],
  ["50", "50"],
  ["1", "5"],
  ["0", "5"],
  ["999", "480"],
] as const;

describe("SlotLengthField", () => {
  beforeEach(() => {
    submitted.mockReset();
  });

  it("swaps the dropdown for a number box that starts with the current length", () => {
    render(<LengthForm slotMinutes={45} />);
    expect(screen.queryByRole("spinbutton")).toBeNull();

    pick("Other");

    expect(minutesBox().value).toBe("45");
    screen.getByText("min");
    screen.getByRole("button", { name: "Other", pressed: true });
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it.each(ROUNDED)(
    "shows %s as typed while the form already holds %s, then shows that on leaving the box",
    (typed, length) => {
      showOther();

      type(typed);
      expect(minutesBox().value).toBe(typed);
      expect(formLength()).toBe(length);

      fireEvent.blur(minutesBox());
      expect(minutesBox().value).toBe(length);
      expect(formLength()).toBe(length);
    }
  );

  it.each(ROUNDED)(
    "on Enter after typing %s, shows and submits %s",
    async (typed, length) => {
      showOther();

      type(typed);
      pressEnter(minutesBox());

      await waitFor(() => {
        expect(submitted).toHaveBeenCalledWith({ slotMinutes: Number(length) });
      });
      expect(minutesBox().value).toBe(length);
    }
  );

  it("submits the rounded length by button without leaving the box first", async () => {
    showOther();

    type("48");
    pick("Save");

    await waitFor(() => {
      expect(submitted).toHaveBeenCalledWith({ slotMinutes: 50 });
    });
  });

  it.each(["", "abc"])(
    "keeps the last valid length when the box holds %j",
    async (typed) => {
      showOther();

      type("48");
      type(typed);
      expect(formLength()).toBe("50");
      fireEvent.blur(minutesBox());
      expect(minutesBox().value).toBe("50");

      type(typed);
      pressEnter(minutesBox());
      await waitFor(() => {
        expect(submitted).toHaveBeenCalledWith({ slotMinutes: 50 });
      });
      expect(minutesBox().value).toBe("50");
    }
  );

  it("uses a preset picked afterwards and hides the box", () => {
    showOther();

    type("72");
    fireEvent.blur(minutesBox());
    pick("45 min");

    expect(screen.queryByRole("spinbutton")).toBeNull();
    screen.getByRole("button", { name: "45 min", pressed: true });
    expect(formLength()).toBe("45");

    pick("Other");
    expect(minutesBox().value).toBe("45");
  });

  it("keeps the box open when a preset's length is typed", () => {
    showOther(50);

    type("30");
    expect(minutesBox().value).toBe("30");
    expect(formLength()).toBe("30");

    fireEvent.blur(minutesBox());
    expect(minutesBox().value).toBe("30");
    screen.getByRole("button", { name: "Other", pressed: true });
  });

  it("opens a saved length that is not a preset in the box", () => {
    render(<LengthForm slotMinutes={50} />);

    screen.getByRole("button", { name: "Other", pressed: true });
    expect(minutesBox().value).toBe("50");
  });
});
