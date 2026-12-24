import type { Preferences } from "@bmc/models/user";
import { render, screen } from "@testing-library/react";
import { describe, it } from "vitest";

import { FormatProvider } from "@/components/format-provider";
import { useFormat } from "@/components/use-format";

const AMERICAN: Preferences = {
  dateFormat: "mdy",
  timeFormat: "12h",
  weekStart: "sunday",
};

const Sample = () => {
  const { formatDate, formatTime, weekStartsOn } = useFormat();

  return (
    <p>{`${formatDate("2027-01-09")} ${formatTime(1085)} ${weekStartsOn}`}</p>
  );
};

describe("useFormat", () => {
  it("gives the defaults outside a provider", () => {
    render(<Sample />);

    screen.getByText("09/01/2027 18:05 1");
  });

  it("gives the provider's preferences, and new ones as soon as they change", () => {
    const { rerender } = render(
      <FormatProvider preferences={AMERICAN}>
        <Sample />
      </FormatProvider>
    );
    screen.getByText("01/09/2027 6:05 pm 0");

    rerender(
      <FormatProvider preferences={{ ...AMERICAN, dateFormat: "ymd" }}>
        <Sample />
      </FormatProvider>
    );
    screen.getByText("2027-01-09 6:05 pm 0");
  });
});
