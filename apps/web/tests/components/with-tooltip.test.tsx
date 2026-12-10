import { Button } from "@bmc/ui/components/button";
import { fireEvent, screen } from "@testing-library/react";
import { describe, it } from "vitest";

import { WithTooltip } from "@/components/with-tooltip";

import { renderWithRouter } from "../render-with-router";

describe("WithTooltip", () => {
  it("shows its label when the button gets focus", async () => {
    renderWithRouter(
      <WithTooltip label="Rename Mechanical">
        <Button aria-label="Rename Mechanical" size="icon" />
      </WithTooltip>
    );

    fireEvent.focus(
      await screen.findByRole("button", { name: "Rename Mechanical" })
    );

    // The aria-label is not text, so the only text match is the tooltip.
    await screen.findByText("Rename Mechanical");
  });
});
