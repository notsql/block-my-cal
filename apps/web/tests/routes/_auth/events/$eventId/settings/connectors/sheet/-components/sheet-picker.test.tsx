import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SheetPicker } from "@/routes/_auth/events/$eventId/settings/connectors/sheet/-components/sheet-picker";

// The real element loads Google's scripts and draws Google's own dialog.
vi.mock("@googleworkspace/drive-picker-element", () => ({}));

vi.mock("@/env", () => ({
  ENV: { VITE_GOOGLE_API_KEY: "api-key-1", VITE_GOOGLE_APP_ID: "123456" },
}));

const picker = async (container: HTMLElement): Promise<Element> =>
  await waitFor(() => {
    const found = container.querySelector("drive-picker");

    if (!found) {
      throw new Error("No picker yet");
    }

    return found;
  });

describe("SheetPicker", () => {
  const onPicked = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    onPicked.mockReset();
    onCancel.mockReset();
  });

  it("opens Google's picker on the organiser's spreadsheets, with their access", async () => {
    const { container } = render(
      <SheetPicker onCancel={onCancel} onPicked={onPicked} token="token-1" />
    );

    const found = await picker(container);
    expect(found.getAttribute("oauth-token")).toBe("token-1");
    expect(found.getAttribute("app-id")).toBe("123456");
    expect(found.getAttribute("developer-key")).toBe("api-key-1");
    expect(
      found.querySelector("drive-picker-docs-view")?.getAttribute("mime-types")
    ).toBe("application/vnd.google-apps.spreadsheet");
  });

  it("hands back the sheet the organiser picked", async () => {
    const { container } = render(
      <SheetPicker onCancel={onCancel} onPicked={onPicked} token="token-1" />
    );

    (await picker(container)).dispatchEvent(
      new CustomEvent("picker-picked", {
        detail: { action: "picked", docs: [{ id: "picked-1" }] },
      })
    );

    expect(onPicked).toHaveBeenCalledWith("picked-1");
  });

  it.each(["picker-canceled", "picker-error"])(
    "gives up when Google sends %s",
    async (type) => {
      const { container } = render(
        <SheetPicker onCancel={onCancel} onPicked={onPicked} token="token-1" />
      );

      (await picker(container)).dispatchEvent(
        new CustomEvent(type, { detail: {} })
      );

      expect(onCancel).toHaveBeenCalled();
      expect(onPicked).not.toHaveBeenCalled();
    }
  );
});
