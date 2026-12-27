import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormMessage } from "@/components/booking/form-message";

import { getMessage, visibleText } from "./message-queries";

const APPLY = "https://example.com/apply";

// What no message may create, whatever is typed.
const UNSUPPORTED =
  "h1, h2, h3, h4, h5, h6, blockquote, pre, code, hr, img, table, del, s, b, input";

const texts = (elements: HTMLElement[]) =>
  elements.map((element) => visibleText(element));

const expectSafeLink = (link: HTMLElement, address: string) => {
  expect(link.getAttribute("href")).toBe(address);
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer nofollow");
};

// Shows the text after a bold paragraph, so that Markdown is known to be on.
const renderAfterBold = (typed: string) => {
  const { container } = render(
    <FormMessage message={`**Note**\n\n${typed}`} />
  );
  expect(texts(screen.getAllByRole("strong"))).toEqual(["Note"]);

  return container;
};

describe("FormMessage", () => {
  it("renders nothing without a message", () => {
    const { container } = render(<FormMessage message="" />);

    expect(container.childNodes).toHaveLength(0);
  });

  it("takes classes for what is around it, besides its own", () => {
    const { container, rerender } = render(<FormMessage message="Hi" />);
    const own = [...(container.firstElementChild?.classList ?? [])];

    rerender(<FormMessage className="text-sm" message="Hi" />);

    expect([...(container.firstElementChild?.classList ?? [])]).toEqual(
      expect.arrayContaining([...own, "text-sm"])
    );
  });

  describe("lines and paragraphs", () => {
    it("shows one line break as a line break", () => {
      const message = "Welcome!\nBring your student card.";
      render(<FormMessage message={message} />);

      getMessage(message);
      expect(screen.getAllByRole("paragraph")).toHaveLength(1);
    });

    it("separates paragraphs at a blank line", () => {
      render(<FormMessage message={"Welcome!\n\nBring your card.\nThanks"} />);

      expect(texts(screen.getAllByRole("paragraph"))).toEqual([
        "Welcome!",
        "Bring your card.\nThanks",
      ]);
    });
  });

  describe("bold and italic", () => {
    it("makes **text** bold", () => {
      render(<FormMessage message="Bring your **student card** today" />);

      expect(screen.getByRole("strong").textContent).toBe("student card");
      getMessage("Bring your student card today");
    });

    it.each(["*today*", "_today_"])("makes %s italic", (typed) => {
      render(<FormMessage message={`Come ${typed} please`} />);

      expect(screen.getByRole("emphasis").textContent).toBe("today");
      getMessage("Come today please");
    });

    it.each(["**bring *your* card**", "**bring _your_ card**"])(
      "nests italic in bold (%s)",
      (message) => {
        render(<FormMessage message={message} />);

        const bold = screen.getByRole("strong");
        expect(bold.textContent).toBe("bring your card");
        expect(within(bold).getByRole("emphasis").textContent).toBe("your");
      }
    );

    it("nests bold in italic", () => {
      render(<FormMessage message="*bring **your** card*" />);

      const italic = screen.getByRole("emphasis");
      expect(italic.textContent).toBe("bring your card");
      expect(within(italic).getByRole("strong").textContent).toBe("your");
    });

    it("combines them on the same words", () => {
      render(<FormMessage message="***today***" />);

      expect(screen.getByRole("strong").textContent).toBe("today");
      expect(screen.getByRole("emphasis").textContent).toBe("today");
      getMessage("today");
    });
  });

  describe("lists", () => {
    it.each(["-", "*"])("makes lines starting %s a bulleted list", (marker) => {
      render(
        <FormMessage
          message={`Bring:\n${marker} your **card**\n${marker} a pen`}
        />
      );

      const list = screen.getByRole("list");
      expect(list.tagName).toBe("UL");
      expect(list.classList.contains("list-disc")).toBe(true);
      expect(texts(within(list).getAllByRole("listitem"))).toEqual([
        "your card",
        "a pen",
      ]);
      expect(within(list).getByRole("strong").textContent).toBe("card");
      getMessage("Bring:");
    });

    it.each([1, 3])("numbers a list from %d", (start) => {
      render(<FormMessage message={`${start}. Apply\n${start + 1}. Wait`} />);

      const list = screen.getByRole("list");
      expect(list).toBeInstanceOf(HTMLOListElement);
      expect(list).toHaveProperty("start", start);
      expect(list.classList.contains("list-decimal")).toBe(true);
      expect(texts(within(list).getAllByRole("listitem"))).toEqual([
        "Apply",
        "Wait",
      ]);
    });

    it("nests lists", () => {
      render(
        <FormMessage message={"- Bring\n  1. a card\n  2. a pen\n- Smile"} />
      );

      const [outer, inner] = screen.getAllByRole("list") as [
        HTMLElement,
        HTMLElement,
      ];
      expect(screen.getAllByRole("list")).toHaveLength(2);
      expect(outer.tagName).toBe("UL");
      expect(outer.children).toHaveLength(2);
      expect(inner.tagName).toBe("OL");
      expect(inner.parentElement).toBe(outer.children[0]);
      expect(texts(within(inner).getAllByRole("listitem"))).toEqual([
        "a card",
        "a pen",
      ]);
    });
  });

  describe("named links", () => {
    it.each([APPLY, "http://example.com/apply?size=1&colour=red#top"])(
      "links the text to %s, in a new tab",
      (address) => {
        render(<FormMessage message={`Please [apply here](${address}).`} />);

        expectSafeLink(
          screen.getByRole("link", { name: "apply here" }),
          address
        );
        getMessage("Please apply here.");
      }
    );

    it("formats the text inside", () => {
      render(<FormMessage message={`[Apply **right** *now*](${APPLY})`} />);

      const link = screen.getByRole("link", { name: "Apply right now" });
      expectSafeLink(link, APPLY);
      expect(within(link).getByRole("strong").textContent).toBe("right");
      expect(within(link).getByRole("emphasis").textContent).toBe("now");
    });

    it("has no second link when the text is an address too", () => {
      render(
        <FormMessage message={`[See https://example.com/faq now](${APPLY})`} />
      );

      const links = screen.getAllByRole("link");
      expect(links.map(({ textContent }) => textContent)).toEqual([
        "See https://example.com/faq now",
      ]);
      expect(links[0]?.getAttribute("href")).toBe(APPLY);
    });

    it.each([
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,hello",
      "mailto:ada@example.com",
      "ftp://example.com/apply",
      "/apply",
      "apply",
      "#apply",
      "//example.com/apply",
    ])("shows only the text of one to %s", (address) => {
      const { container } = render(
        <FormMessage message={`Please [apply **here**](${address}) today`} />
      );

      getMessage("Please apply here today");
      expect(screen.getByRole("strong").textContent).toBe("here");
      expect(container.querySelector("a")).toBeNull();
    });
  });

  describe("bare addresses", () => {
    it.each([
      APPLY,
      "http://example.com/apply",
      "https://example.com/a/b.html?size=1&colour=red#top",
      "https://example.com/_draft_/form",
      "https://example.com/snake_case_name",
    ])("links %s, in a new tab", (address) => {
      const message = `Read ${address} first`;
      render(<FormMessage message={message} />);

      expectSafeLink(screen.getByRole("link", { name: address }), address);
      getMessage(message);
    });

    it("links every address, across lines", () => {
      const message = `One: ${APPLY}\nhttps://example.com/faq\nBye`;
      render(<FormMessage message={message} />);

      expect(
        screen.getAllByRole("link").map((link) => link.getAttribute("href"))
      ).toEqual([APPLY, "https://example.com/faq"]);
      getMessage(message);
    });

    const PUNCTUATION = [
      ...[".", ",", ")", "]", "!", "?", ";", ":", ").", "..."],
      ...[
        "。",
        "，",
        "、",
        "！",
        "？",
        "；",
        "：",
        "）",
        "）。",
        "…",
        "’",
        "”",
      ],
    ];

    it.each(PUNCTUATION)(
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

    it.each(PUNCTUATION)(
      "leaves %s out of the link inside bold too",
      (punctuation) => {
        render(<FormMessage message={`**See ${APPLY}${punctuation}**`} />);

        const bold = screen.getByRole("strong");
        expect(bold.textContent).toBe(`See ${APPLY}${punctuation}`);
        expectSafeLink(within(bold).getByRole("link", { name: APPLY }), APPLY);
      }
    );

    it.each([
      ["bold", `**${APPLY}**`, "strong"],
      ["italic", `*${APPLY}*`, "emphasis"],
      ["underscored italic", `_${APPLY}_`, "emphasis"],
      ["a list item", `- ${APPLY}`, "listitem"],
      ["a numbered item", `1. ${APPLY}`, "listitem"],
    ])("links one that is all of %s", (_case, message, role) => {
      render(<FormMessage message={message} />);

      const link = within(screen.getByRole(role)).getByRole("link", {
        name: APPLY,
      });
      expectSafeLink(link, APPLY);
      getMessage(APPLY);
    });

    it("keeps brackets that belong to the address", () => {
      const address = "https://example.com/apply_(2027)";
      render(<FormMessage message={`- (see ${address})`} />);

      const item = screen.getByRole("listitem");
      expect(item.textContent).toBe(`(see ${address})`);
      expectSafeLink(within(item).getByRole("link"), address);
    });

    it.each([
      "javascript:alert(1)",
      "data:text/html,hello",
      "example.com/apply",
      "www.example.com",
      "ada@example.com",
      "mailto:ada@example.com",
      "<ada@example.com>",
    ])("leaves %s as plain text", (typed) => {
      const container = renderAfterBold(typed);

      getMessage(`Note\n\n${typed}`, container.parentElement ?? undefined);
      expect(container.querySelector("a")).toBeNull();
    });
  });

  describe("anything else", () => {
    it.each([
      ["a heading", "# Hi"],
      ["a smaller heading", "### Hi ###\nthere"],
      ["text underlined with ===", "Hi\n==="],
      ["text underlined with ---", "Hi\n---"],
      ["a quote", "> hi\n> there"],
      ["inline code", "Type `hello` here"],
      ["fenced code", "```js\nconst size = 1;\n```"],
      ["tilde-fenced code", "~~~\nconst size = 1;\n~~~"],
      ["a rule of dashes", "---"],
      ["a rule of asterisks", "***"],
      ["a rule of underscores", "___"],
      ["an image", "![alt](https://example.com/a.png)"],
      ["a reference definition", "[a]: https://example.com"],
      ["a reference and its definition", "See [a]\n\n[a]: https://example.com"],
      ["a table", "| a | b |\n| - | - |\n| 1 | 2 |"],
      ["struck text", "~~strike~~"],
      ["inline HTML", "<b>Bold</b> <img src=x onerror=alert(1)>"],
      ["a block of HTML", "<div>\nHi\n</div>"],
      ["an HTML comment", "<!-- hi -->"],
      ["an address in angle brackets", "<https://example.com>"],
      ["a character reference", "Fish &amp; chips &copy; 2027"],
      ["a backslash at the end of a line", "First\\\nsecond"],
      ["a lone asterisk", "5 * 3"],
      ["underscores in a word", "snake_case_name"],
      ["a marker that is never closed", "**open"],
      ["an italic marker that is never closed", "_open"],
    ])("shows %s exactly as typed", (_case, typed) => {
      const container = renderAfterBold(typed);

      expect(visibleText(container)).toBe(`Note\n\n${typed}`);
      expect(container.querySelector(UNSUPPORTED)).toBeNull();
      expect(screen.queryByRole("emphasis")).toBeNull();
    });

    it("shows a four-space indented line as text", () => {
      const container = renderAfterBold("    Bring a card");

      expect(visibleText(container)).toBe("Note\n\nBring a card");
      expect(container.querySelector(UNSUPPORTED)).toBeNull();
    });

    it.each([
      ["\\*not italic\\*", "*not italic*"],
      ["\\_not italic\\_", "_not italic_"],
      ["\\*\\*not bold\\*\\*", "**not bold**"],
      ["\\- not a list", "- not a list"],
      ["\\[not a link\\](/apply)", "[not a link](/apply)"],
    ])("shows the escaped markers of %s", (typed, shown) => {
      const container = renderAfterBold(typed);

      expect(visibleText(container)).toBe(`Note\n\n${shown}`);
      expect(container.querySelector("em, ul, a")).toBeNull();
    });
  });
});
