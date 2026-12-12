import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ErrorPage } from "@/components/error-page";

// Renders a route whose load runs `load`, with ErrorPage catching its failure.
const renderFailingRoute = (load: () => Promise<void>) => {
  const rootRoute = createRootRoute({
    beforeLoad: load,
    component: () => <h1>Loaded</h1>,
    errorComponent: ErrorPage,
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  render(<RouterProvider router={router} />);
};

describe("ErrorPage", () => {
  it("links home without showing the raw error", async () => {
    renderFailingRoute(() =>
      Promise.reject(new Error("relation does not exist"))
    );

    await screen.findByRole("heading", { name: "Something went wrong" });
    screen.getByRole("link", { name: "Go to the home page" });
    expect(screen.queryByText("relation does not exist")).toBeNull();
  });

  it("loads the page again when the visitor tries again", async () => {
    const load = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockResolvedValueOnce(undefined);
    renderFailingRoute(load);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", { name: "Loaded" });
  });
});
