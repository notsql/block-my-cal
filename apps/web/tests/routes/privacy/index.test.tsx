import { screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { Route } from "@/routes/privacy/index";

import { headMeta } from "../../head-meta";
import { renderWithRouter } from "../../render-with-router";

const PrivacyPage = Route.options.component as ComponentType;
const UPDATED = /Last updated \d{2}\/\d{2}\/\d{4}/u;
const ALL_FILES = /covers every file in your OneDrive/u;
const PICKER_ACCESS = /OneDrive\.ReadOnly/u;
const EMAILED_CODES = /sign-in codes?/iu;
const CODES_EXPIRE = /expires?\b/iu;
const NEW_PASSWORD =
  /password[^.]*\boptional\b|\boptional\b[^.]*password|guessing passwords/iu;
const OLD_PASSWORD =
  /(?=[^.]*\bhashed\b)(?=[^.]*\b(?:older|earlier|previous|before)\b)[^.]*\bpassword\b/iu;
const UNTIL_CODE_OR_DELETION =
  /\buntil\b[^.]*\bsign(?:s|ed)? in\b[^.]*\bcode\b[^.]*\bdelet(?:e|ed|ion)\b/iu;
const PROVIDER_PASSWORD = /We never see your Google or Microsoft password/u;
const PICTURE = /\bpicture\b/iu;
const NOT_STORED = /\b(?:not|never|no longer)\b/iu;
const OLDER_ACCOUNT = /\b(?:older|earlier|previous|before)\b/iu;
const UNTIL_DELETED = /\buntil\b.*\bdelet(?:e|ed|ion)\b/iu;
const FORMAT_SETTINGS =
  /(?=[^.]*\bdate\b)(?=[^.]*\btime\b)(?=[^.]*\bweek\b)[^.]*\b(?:settings|preferences)\b/iu;
const ACCOUNT_PAGE =
  /\bdelet(?:e|ing)\b.*\bAccount page\b|\bAccount page\b.*\bdelet/u;
const HAND_OVER = /\bhand(?:ed)?\b[^.]*\bover\b[^.]*\bdelet(?:e|ed)\b/iu;
const ONLY_BY_ASKING = /\buntil you ask us\b/iu;
const LIMITED_USE = /Limited Use requirements/u;

describe("Privacy policy", () => {
  it("names itself and when it last changed", async () => {
    renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });
    screen.getByText(UPDATED);
  });

  it("says how notcal uses Google user data", async () => {
    renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { name: "Google user data" });
    screen.getByText(LIMITED_USE);
  });

  it("says how far Microsoft's file access reaches", async () => {
    renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { name: "Microsoft user data" });
    screen.getByText(ALL_FILES);
    screen.getByText(PICKER_ACCESS);
  });

  it("says that sign-in codes are emailed and expire", async () => {
    const { container } = renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });
    const { textContent } = container;

    expect(textContent).toMatch(EMAILED_CODES);
    expect(textContent).toMatch(CODES_EXPIRE);
  });

  it("claims no password for new sign-ins, only one that older accounts may still have", async () => {
    const { container } = renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });
    const { textContent } = container;

    expect(textContent).not.toMatch(NEW_PASSWORD);
    expect(textContent).toMatch(OLD_PASSWORD);
    expect(textContent).toMatch(UNTIL_CODE_OR_DELETION);
    expect(textContent).toMatch(PROVIDER_PASSWORD);
  });

  it("claims no Google profile picture for new sign-ins, only one that older accounts may still have", async () => {
    const { container } = renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });
    const sentences = (container.textContent ?? "")
      .split(".")
      .filter((sentence) => PICTURE.test(sentence));

    expect(
      sentences.filter(
        (sentence) =>
          !(NOT_STORED.test(sentence) || OLDER_ACCOUNT.test(sentence))
      )
    ).toEqual([]);
    expect(
      sentences.some(
        (sentence) =>
          OLDER_ACCOUNT.test(sentence) && UNTIL_DELETED.test(sentence)
      )
    ).toBe(true);
  });

  it("says that the date, time and week settings are stored", async () => {
    const { container } = renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });

    expect(container.textContent).toMatch(FORMAT_SETTINGS);
  });

  it("says that people can delete their own account, and what must happen first", async () => {
    renderWithRouter(<PrivacyPage />);

    const section = await screen.findByRole("region", {
      name: "How long we keep it",
    });

    expect(section.textContent).toMatch(ACCOUNT_PAGE);
    expect(section.textContent).toMatch(HAND_OVER);
    expect(section.textContent).not.toMatch(ONLY_BY_ASKING);
    within(section).getByRole("link", { name: "dev@notdns.me" });
  });

  it("lists every section in its contents", async () => {
    renderWithRouter(<PrivacyPage />);

    const contents = await screen.findByRole("navigation", {
      name: "On this page",
    });
    const sections = screen.getAllByRole("heading", { level: 2 });

    expect(contents.querySelectorAll("a")).toHaveLength(sections.length);
  });

  it("gives an address to write to", async () => {
    renderWithRouter(<PrivacyPage />);

    const links = await screen.findAllByRole("link", { name: "dev@notdns.me" });

    expect(links[0]?.getAttribute("href")).toBe("mailto:dev@notdns.me");
  });

  it("tells search engines and link previews what it is and where it lives", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta)).toEqual({
      title: "Privacy policy · notcal",
      "name=description":
        "What notcal collects, why, who sees it, and how to have it corrected or deleted.",
      "name=robots": "index, follow",
      "property=og:title": "Privacy policy · notcal",
      "property=og:description":
        "What notcal collects, why, who sees it, and how to have it corrected or deleted.",
      "property=og:url": "https://bmc.test/privacy",
    });
    expect(head?.links).toEqual([
      { rel: "canonical", href: "https://bmc.test/privacy" },
    ]);
  });
});
