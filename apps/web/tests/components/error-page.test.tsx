import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ErrorPage } from "@/components/error-page";

import { renderWithRouter } from "../render-with-router";

describe("ErrorPage", () => {
  it("offers a retry without showing the raw error", async () => {
    const reset = vi.fn();
    renderWithRouter(
      <ErrorPage error={new Error("relation does not exist")} reset={reset} />
    );

    await screen.findByRole("heading", { name: "Something went wrong" });
    screen.getByRole("link", { name: "Go to the home page" });
    expect(screen.queryByText("relation does not exist")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(reset).toHaveBeenCalledOnce();
  });
});
