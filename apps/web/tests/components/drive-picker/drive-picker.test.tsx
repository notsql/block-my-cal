import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DrivePicker } from "@/components/drive-picker/drive-picker";

// The real element loads Google's scripts and draws Google's own dialog.
vi.mock("@googleworkspace/drive-picker-element", () => ({}));

vi.mock("@/env", () => ({
  ENV: { VITE_GOOGLE_API_KEY: "api-key-1", VITE_GOOGLE_APP_ID: "123456" },
}));

const FORM_TYPE = "application/vnd.google-apps.form";

describe("DrivePicker", () => {
  const onPicked = vi.fn();
  const onCancel = vi.fn();

  const openPicker = async (): Promise<Element> => {
    const { container } = render(
      <DrivePicker
        mimeType={FORM_TYPE}
        onCancel={onCancel}
        onPicked={onPicked}
        title="Choose a form"
        token="token-1"
      />
    );

    return await waitFor(() => {
      const found = container.querySelector("drive-picker");

      if (!found) {
        throw new Error("No picker yet");
      }

      return found;
    });
  };

  beforeEach(() => {
    onPicked.mockReset();
    onCancel.mockReset();
  });

  it("opens Google's picker on files of the given type, with the member's access", async () => {
    const picker = await openPicker();

    expect(picker.getAttribute("oauth-token")).toBe("token-1");
    expect(picker.getAttribute("app-id")).toBe("123456");
    expect(picker.getAttribute("developer-key")).toBe("api-key-1");
    expect(picker.getAttribute("title")).toBe("Choose a form");
    expect(
      picker.querySelector("drive-picker-docs-view")?.getAttribute("mime-types")
    ).toBe(FORM_TYPE);
  });

  it("hands back the ID of the file picked", async () => {
    (await openPicker()).dispatchEvent(
      new CustomEvent("picker-picked", {
        detail: { action: "picked", docs: [{ id: "picked-1" }] },
      })
    );

    expect(onPicked).toHaveBeenCalledExactlyOnceWith("picked-1");
    expect(onCancel).not.toHaveBeenCalled();
  });

  it.each([
    ["picker-canceled", {}],
    ["picker-error", {}],
    ["picker-picked", { action: "picked", docs: [] }],
  ])("gives up when Google sends %s with %j", async (type, detail) => {
    (await openPicker()).dispatchEvent(new CustomEvent(type, { detail }));

    expect(onCancel).toHaveBeenCalled();
    expect(onPicked).not.toHaveBeenCalled();
  });
});
