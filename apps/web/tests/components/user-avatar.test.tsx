import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UserAvatar } from "@/components/user-avatar";
import { avatarFor } from "@/lib/avatar";

describe("UserAvatar", () => {
  // jsdom never loads images, so this fails if the face waits for a load event.
  it("shows the person's face straight away, with no placeholder", () => {
    const { container } = render(<UserAvatar userId="user-ada" />);

    expect(screen.getByAltText("").getAttribute("src")).toBe(
      avatarFor("user-ada")
    );
    expect(container.textContent).toBe("");
  });

  it("adds nothing to the name of the control it sits in", () => {
    render(
      <button type="button">
        <UserAvatar size="sm" userId="user-ada" />
        Ada
      </button>
    );

    screen.getByAltText("");
    screen.getByRole("button", { name: "Ada" });
  });
});
