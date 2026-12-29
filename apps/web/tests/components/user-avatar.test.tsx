import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as UserAvatarModule from "@/components/user-avatar";

const AVATAR = "@/lib/avatar";
const FACE = "data:image/svg+xml;utf8,face-of-";

// The avatar code as the component's import finds it: held back until `arrive` or `fail`.
const holdAvatarCode = () => {
  const { promise, reject, resolve } = Promise.withResolvers<object>();
  vi.doMock(AVATAR, () => promise);

  return {
    arrive: () => {
      resolve({ avatarFor: (userId: string) => `${FACE}${userId}` });
    },
    fail: () => {
      reject(new Error("Failed to fetch dynamically imported module"));
    },
  };
};

// The component itself never waits for the avatar code.
const importUserAvatar = async () => {
  let loaded: typeof UserAvatarModule | undefined;
  import("@/components/user-avatar").then((module) => {
    loaded = module;
  });

  return await vi.waitFor(() => {
    if (loaded === undefined) {
      throw new Error("UserAvatar can't be imported before the avatar code");
    }

    return loaded;
  });
};

const settle = async () => {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
};

const circleIn = (container: HTMLElement) =>
  container.querySelector(".bg-muted");

const sizeIn = (container: HTMLElement) =>
  container.querySelector("[data-size]")?.getAttribute("data-size");

describe("UserAvatar", () => {
  beforeEach(() => {
    // Each test starts as a page that has loaded no avatar code.
    vi.resetModules();
  });

  afterEach(() => {
    vi.doUnmock(AVATAR);
  });

  it("shows a plain circle of the same size, adding nothing to the name, then the face", async () => {
    const code = holdAvatarCode();
    const { UserAvatar } = await importUserAvatar();

    const { container } = render(
      <button type="button">
        <UserAvatar size="sm" userId="user-ada" />
        Ada
      </button>
    );

    expect(circleIn(container)).not.toBeNull();
    expect(sizeIn(container)).toBe("sm");
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("Ada");
    screen.getByRole("button", { name: "Ada" });

    code.arrive();

    const face = await screen.findByAltText("");
    expect(face.getAttribute("src")).toBe(`${FACE}user-ada`);
    expect(circleIn(container)).toBeNull();
    expect(sizeIn(container)).toBe("sm");
    screen.getByRole("button", { name: "Ada" });
  });

  it("shows later faces at once, without the circle", async () => {
    const code = holdAvatarCode();
    const { UserAvatar } = await importUserAvatar();
    const first = render(<UserAvatar userId="user-ada" />);
    expect(circleIn(first.container)).not.toBeNull();
    code.arrive();
    await screen.findByAltText("");
    first.unmount();

    const { container } = render(<UserAvatar userId="user-grace" />);

    expect(screen.getByAltText("").getAttribute("src")).toBe(
      `${FACE}user-grace`
    );
    expect(circleIn(container)).toBeNull();
  });

  // An unhandled rejection fails the run too.
  it("keeps the circle, and everything around it, when the face can't load", async () => {
    const code = holdAvatarCode();
    const { UserAvatar } = await importUserAvatar();
    const { container } = render(
      <button type="button">
        <UserAvatar userId="user-ada" />
        Ada
      </button>
    );

    code.fail();
    await settle();

    expect(circleIn(container)).not.toBeNull();
    expect(container.querySelector("img")).toBeNull();
    screen.getByRole("button", { name: "Ada" });
  });
});
