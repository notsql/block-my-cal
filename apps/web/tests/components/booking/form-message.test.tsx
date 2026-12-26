import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormMessage } from "@/components/booking/form-message";

import { getMessage } from "./message-queries";
import { keepsLineBreaks } from "./question-queries";

const APPLY = "https://example.com/apply";

describe("FormMessage", () => {
  it("renders nothing without a message", () => {
    const { container } = render(<FormMessage message="" />);

    expect(container.childNodes).toHaveLength(0);
  });

  it("keeps line breaks", () => {
    const message = "Welcome!\n\nBring your student card.";
    render(<FormMessage message={message} />);

    expect(keepsLineBreaks(getMessage(message))).toBe(true);
  });

  it.each([
    APPLY,
    "http://example.com/apply",
    "https://example.com/a/b.html?size=1&colour=red#top",
  ])("links %s, in a new tab", (address) => {
    const message = `Read ${address} first`;
    render(<FormMessage message={message} />);

    const link = screen.getByRole("link", { name: address });
    expect(link.getAttribute("href")).toBe(address);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    getMessage(message);
  });

  it("links every address, across lines", () => {
    const message = `One: ${APPLY}\nhttps://example.com/faq\nBye`;
    render(<FormMessage message={message} />);

    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    ).toEqual([APPLY, "https://example.com/faq"]);
    expect(keepsLineBreaks(getMessage(message))).toBe(true);
  });

  it.each([".", ",", ")", "]", "!", "?", ";", ":", ").", "..."])(
    "leaves %s after an address out of its link",
    (punctuation) => {
      const message = `See ${APPLY}${punctuation} Thanks`;
      render(<FormMessage message={message} />);

      const link = screen.getByRole("link");
      expect(link.textContent).toBe(APPLY);
      expect(link.getAttribute("href")).toBe(APPLY);
      getMessage(message);
    }
  );

  it.each([
    "javascript:alert(1)",
    "data:text/html,hello",
    "example.com/apply",
    "www.example.com",
    "<b>Bold</b> <img src=x onerror=alert(1)>",
  ])("shows %s as plain text", (message) => {
    const { container } = render(<FormMessage message={message} />);

    getMessage(message);
    expect(container.querySelector("a, b, img")).toBeNull();
  });
});
