import type { FormItemView } from "@bmc/models/form-item";
import { QueryObserver } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { scopedToken } from "@/lib/scoped-token";
import { Route } from "@/routes/_auth/events/$eventId/form/import/google/index";
import { orpc } from "@/utils/orpc";

import { api, refusal, resetApi } from "../../../../../../../api-fake";
import { click } from "../../../../../../../click";
import { getMessage } from "../../../../../../../components/booking/message-queries";
import { descriptions } from "../../../../../../../components/booking/question-queries";
import { openRoute } from "../../../../../../../open-routes";
import {
  isDisabled,
  queryClientWithoutRetries,
} from "../../../../../../../settings-fixtures";
import { visibleText } from "../../../../../../../visible-text";
import { eventFixture } from "../../../-components/event-fixture";
import { settle } from "../../-components/form-page";
import {
  googleChoice,
  googleForm,
  googleQuestion,
  values,
} from "./-components/google-fixture";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../../api-fake")).apiFake
);

vi.mock("@/lib/auth-client", () => ({ authClient: { linkSocial: vi.fn() } }));

vi.mock("@/lib/scoped-token", () => ({ scopedToken: vi.fn() }));

// The real element loads Google's scripts and draws Google's own dialog.
vi.mock("@googleworkspace/drive-picker-element", () => ({}));

const EVENT_ID = "evt_01jh0000000000000000000000";
const FORM_TAB = `/events/${EVENT_ID}/form`;
const ADDRESS = `${FORM_TAB}/import/google`;
const DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";
const READ_FAILED = "We couldn't read that form.";
const EMPTY = "This form has no questions we can import.";
const ADD = "Add to form";
const FORM_MESSAGE = "Form message";
const REPLACES = "This replaces your current message.";
const WELCOME = "Welcome to the club!";
const ANOTHER = "Choose another form";
const CONNECT = "Connect Google";
// Not matched by "Not required".
const REQUIRED = /(?<!not )required/iu;
const LET_US_READ = /Google didn['’]t let us read/iu;
const ALWAYS_ASKED = /always asked/iu;
const BOOKINGS_OPEN = /bookings are open/iu;
const ONLY_PICKED = /only the form/iu;

const number = googleQuestion("Student number", { textQuestion: {} });
const about = { itemId: "2", title: "About you", pageBreakItem: {} };
const colour = googleQuestion(
  "Colour",
  googleChoice("RADIO", values("Red", "Blue"))
);
const logo = { itemId: "4", title: "Logo", imageItem: {} };

const NUMBER = {
  description: "",
  kind: "short_text",
  label: "Student number",
  options: [],
  pattern: "",
  required: false,
};
const ABOUT = { ...NUMBER, kind: "section", label: "About you" };
const COLOUR = {
  ...NUMBER,
  kind: "single_choice",
  label: "Colour",
  options: ["Red", "Blue"],
};

const fetchMock = vi.fn<typeof fetch>();

const serveDescribed = (
  description: string | undefined,
  ...items: object[]
) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json(googleForm(items, { description })))
  );
};

const serveGoogle = (...items: object[]) => {
  serveDescribed(undefined, ...items);
};

const refuseGoogle = (status: number) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json({}, { status }))
  );
};

const openPage = async () =>
  await openRoute({
    address: ADDRESS,
    blank: ["/events/$eventId", "/events/$eventId/form"],
    id: "/_auth/events/$eventId/form/import/google/",
    path: "/events/$eventId/form/import/google/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });

type Page = Awaited<ReturnType<typeof openPage>>;

const findPicker = () => document.querySelector("drive-picker");

const picker = async (): Promise<Element> =>
  await waitFor(() => {
    const found = findPicker();

    if (found === null) {
      throw new Error("Google's picker is not open");
    }

    return found;
  });

const send = async (type: string, detail: object = {}) => {
  const open = await picker();

  fireEvent(open, new CustomEvent(type, { detail }));
};

const pick = async (id = "form-1") => {
  await send("picker-picked", { action: "picked", docs: [{ id }] });
};

const button = (name: string) => screen.getByRole("button", { name });

const press = async (name: string) => {
  click(await screen.findByRole("button", { name }));
};

const openPreview = async (...items: object[]) => {
  serveGoogle(...items);
  const page = await openPage();
  await pick();
  await screen.findByRole("heading", { level: 3, name: "Club sign-up" });

  return page;
};

// The preview of a form whose description can become the message.
const openDescribed = async (description: string, ...items: object[]) => {
  serveDescribed(description, ...items);
  const page = await openPage();
  await pick();
  await screen.findByRole("checkbox", { name: FORM_MESSAGE });

  return page;
};

const isTicked = (control: HTMLElement) =>
  control.getAttribute("aria-checked") === "true" ||
  (control instanceof HTMLInputElement && control.checked);

const box = (name: string) => screen.getByRole("checkbox", { name });

const pageText = () => visibleText(document.body);

const lastRead = (): string => {
  const [target] = fetchMock.mock.lastCall ?? [];

  return new Request(target ?? "").url;
};

// Back on the Form tab, with this page gone from the history.
const expectBackOnForm = async ({ router }: Page) => {
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(FORM_TAB);
  });
  expect(router.history.length).toBe(1);
};

describe("importing from Google Drive", () => {
  beforeEach(() => {
    resetApi();
    api("event.get").mockResolvedValue(eventFixture());
    toast.error.mockReset();
    toast.success.mockReset();
    vi.mocked(authClient.linkSocial).mockReset();
    vi.mocked(scopedToken).mockReset().mockResolvedValue("token-1");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    // The router keeps its own history here, so the browser's is put at the same address.
    window.history.replaceState(null, "", ADDRESS);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("is only rendered in the browser", () => {
    expect(Route.options.ssr).toBe(false);
  });

  describe("access to Google", () => {
    const expectSentToGoogle = async () => {
      await waitFor(() => {
        expect(authClient.linkSocial).toHaveBeenCalledOnce();
      });
      expect(vi.mocked(authClient.linkSocial).mock.calls[0]?.[0]).toMatchObject(
        {
          provider: "google",
          scopes: [DRIVE_FILE],
          callbackURL: `${window.location.origin}${ADDRESS}`,
          errorCallbackURL: `${window.location.origin}${ADDRESS}`,
        }
      );
    };

    it("is asked for when there is none, then comes back here", async () => {
      vi.mocked(scopedToken).mockResolvedValue(null);
      await openPage();

      await screen.findByRole("button", { name: CONNECT });
      screen.getByRole("heading", { level: 2, name: "Import questions" });
      expect(pageText()).toMatch(ONLY_PICKED);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(findPicker()).toBeNull();
      expect(scopedToken).toHaveBeenCalledWith({
        provider: "google",
        scope: DRIVE_FILE,
      });
      expect(authClient.linkSocial).not.toHaveBeenCalled();

      await press(CONNECT);

      await expectSentToGoogle();
    });

    it.each([401, 403])(
      "is asked for again when Google answers %i for the form",
      async (status) => {
        refuseGoogle(status);
        await openPage();
        await pick();

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toMatch(LET_US_READ);
        expect(screen.queryByText(READ_FAILED)).toBeNull();

        await press(CONNECT);

        await expectSentToGoogle();
      }
    );
  });

  describe("Google's picker", () => {
    it("opens on the member's forms", async () => {
      await openPage();

      const open = await picker();

      screen.getByRole("heading", { level: 2, name: "Import questions" });
      expect(open.getAttribute("oauth-token")).toBe("token-1");
      expect(
        open.querySelector("drive-picker-docs-view")?.getAttribute("mime-types")
      ).toBe("application/vnd.google-apps.form");
      expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each(["picker-canceled", "picker-error"])(
      "goes back to the Form tab on %s",
      async (type) => {
        const page = await openPage();

        await send(type);

        await expectBackOnForm(page);
        expect(fetchMock).not.toHaveBeenCalled();
      }
    );
  });

  describe("reading the form", () => {
    it("says so until the preview is ready", async () => {
      const answer = Promise.withResolvers<Response>();
      fetchMock.mockReturnValue(answer.promise);
      await openPage();
      await pick("picked-1");

      await screen.findByText("Reading the form…");
      expect(document.querySelector("[data-slot=spinner]")).not.toBeNull();
      expect(lastRead()).toBe("https://forms.googleapis.com/v1/forms/picked-1");

      answer.resolve(Response.json(googleForm([number])));

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(screen.queryByText("Reading the form…")).toBeNull();
    });

    it.each<[string, () => void]>([
      ["Google fails", () => refuseGoogle(500)],
      [
        "Google cannot be reached",
        () => fetchMock.mockRejectedValue(new TypeError("Failed to fetch")),
      ],
    ])("can be tried again on the same form when %s", async (_case, fail) => {
      fail();
      await openPage();
      await pick("picked-1");
      await screen.findByText(READ_FAILED);
      button(ANOTHER);
      expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
      const reads = fetchMock.mock.calls.length;
      serveGoogle(number);

      await press("Try again");

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(screen.queryByText(READ_FAILED)).toBeNull();
      expect(fetchMock.mock.calls.length).toBeGreaterThan(reads);
      expect(lastRead()).toBe("https://forms.googleapis.com/v1/forms/picked-1");
    });

    it("can move on to another form when it fails", async () => {
      refuseGoogle(500);
      await openPage();
      await pick("picked-1");
      await screen.findByText(READ_FAILED);
      serveGoogle(number);

      await press(ANOTHER);
      await pick("picked-2");

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(lastRead()).toBe("https://forms.googleapis.com/v1/forms/picked-2");
    });
  });

  describe("the preview", () => {
    it("lists every item, ticked, in the form's order", async () => {
      await openPreview(number, about, colour);

      const boxes = screen.getAllByRole("checkbox");
      expect(boxes).toEqual([
        box("Student number"),
        box("About you"),
        box("Colour"),
      ]);
      expect(boxes.every(isTicked)).toBe(true);
      expect(isDisabled(button(ADD))).toBe(false);
      expect(
        screen.getByRole("link", { name: "Cancel" }).getAttribute("href")
      ).toBe(FORM_TAB);
      expect(screen.queryByRole("list", { name: "Left out" })).toBeNull();
      expect(findPicker()).toBeNull();
    });

    it.each<[string, object, string[]]>([
      ["a section", about, ["Section"]],
      ["a short question", number, ["Short answer"]],
      [
        "a long question",
        googleQuestion("Why?", { textQuestion: { paragraph: true } }),
        ["Paragraph"],
      ],
      ["a choice", colour, ["Choose one", "Red", "Blue"]],
      [
        "several choices",
        googleQuestion(
          "Diet",
          googleChoice("CHECKBOX", values("Vegan", "Halal"))
        ),
        ["Choose several", "Vegan", "Halal"],
      ],
    ])("shows the kind and options of %s", async (_case, item, shown) => {
      await openPreview(item);

      for (const text of shown) {
        expect(pageText()).toContain(text);
      }
      expect(pageText()).not.toMatch(REQUIRED);
    });

    it("shows that an answer is required", async () => {
      await openPreview(
        googleQuestion("Year", { required: true, textQuestion: {} })
      );

      expect(pageText()).toMatch(REQUIRED);
    });

    it("says what is always asked, and when guests see new questions", async () => {
      await openPreview(number);

      expect(pageText()).toMatch(ALWAYS_ASKED);
      expect(pageText()).toMatch(BOOKINGS_OPEN);
    });

    it("lists what was left out, with the reasons", async () => {
      await openPreview(
        logo,
        number,
        googleQuestion("Your CV", { fileUploadQuestion: {} })
      );

      const list = within(screen.getByRole("list", { name: "Left out" }));
      const rows = list.getAllByRole("listitem");
      expect(rows).toHaveLength(2);
      expect(rows[0]?.textContent).toContain("Logo");
      expect(rows[0]?.textContent).toContain("Images aren't supported");
      expect(rows[1]?.textContent).toContain("Your CV");
      expect(rows[1]?.textContent).toContain("File uploads aren't supported");
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    });

    it("says when nothing can be imported", async () => {
      await openPreview(logo);

      screen.getByText(EMPTY);
      screen.getByRole("list", { name: "Left out" });
      button(ANOTHER);
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    });

    it("can be swapped for another form's", async () => {
      await openPreview(number);
      serveGoogle(colour);

      await press(ANOTHER);
      await pick("picked-2");

      await screen.findByRole("checkbox", { name: "Colour" });
      expect(isTicked(box("Colour"))).toBe(true);
      expect(screen.queryByRole("checkbox", { name: "Student number" })).toBe(
        null
      );
      expect(lastRead()).toBe("https://forms.googleapis.com/v1/forms/picked-2");
    });

    it("cannot be added while nothing is ticked", async () => {
      await openPreview(number, colour);

      click(box("Student number"));
      expect(isDisabled(button(ADD))).toBe(false);
      click(box("Colour"));

      expect(isDisabled(button(ADD))).toBe(true);
      click(button(ADD));
      expect(api("form.import")).not.toHaveBeenCalled();

      click(box("Colour"));
      expect(isDisabled(button(ADD))).toBe(false);
    });
  });

  describe("adding to the form", () => {
    const expectSent = async (...items: object[]) => {
      await waitFor(() => {
        expect(api("form.import")).toHaveBeenCalledExactlyOnceWith({
          eventId: EVENT_ID,
          items,
          title: "Club sign-up",
        });
      });
    };

    it("sends the ticked items in the form's order", async () => {
      await openPreview(number, about, colour);
      click(box("About you"));
      // Ticked again last, but still first in the form.
      click(box("Student number"));
      click(box("Student number"));

      await press(ADD);

      await expectSent(NUMBER, COLOUR);
    });

    it("tells items with the same label apart", async () => {
      await openPreview(
        googleQuestion("Colour", { textQuestion: {} }),
        about,
        colour
      );
      const [first, second] = screen.getAllByRole("checkbox", {
        name: "Colour",
      });
      if (first === undefined || second === undefined) {
        throw new Error("Both items should have a checkbox");
      }

      click(first);

      expect(isTicked(first)).toBe(false);
      expect(isTicked(second)).toBe(true);
      await press(ADD);
      await expectSent(ABOUT, COLOUR);
    });

    it("refreshes the form, says so and goes back to the Form tab", async () => {
      let stored: FormItemView[] = [];
      api("form.get").mockImplementation(() => Promise.resolve(stored));
      api("form.import").mockImplementation(({ items }) => {
        stored = items.map((item: object, index: number) => ({
          ...item,
          answerCount: 0,
          id: `itm_01jh000000000000000000000${index}`,
        }));

        return Promise.resolve(stored);
      });
      const page = await openPreview(number, colour);
      const options = orpc.form.get.queryOptions({
        input: { eventId: EVENT_ID },
      });
      // Stands in for a screen that shows the form.
      const stopWatching = new QueryObserver(
        page.queryClient,
        options
      ).subscribe(() => undefined);
      await waitFor(() => {
        expect(page.queryClient.getQueryData(options.queryKey)).toEqual([]);
      });

      await press(ADD);

      await expectBackOnForm(page);
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Questions added");
      await waitFor(() => {
        expect(page.queryClient.getQueryData(options.queryKey)).toEqual(stored);
      });
      expect(stored).toHaveLength(2);
      stopWatching();
    });

    it("cannot be pressed twice while saving", async () => {
      const save = Promise.withResolvers<FormItemView[]>();
      api("form.import").mockReturnValue(save.promise);
      const page = await openPreview(number);

      await press(ADD);
      await waitFor(() => {
        expect(api("form.import")).toHaveBeenCalledOnce();
      });
      // Its text may say that it is saving.
      const pressed = screen
        .getAllByRole("button")
        .filter((control) => control.textContent !== ANOTHER)
        .filter(isDisabled);
      expect(pressed).toHaveLength(1);
      for (const control of pressed) {
        click(control);
      }
      expect(api("form.import")).toHaveBeenCalledOnce();

      save.resolve([]);
      await expectBackOnForm(page);
    });

    it("stays with the ticks kept when it fails, and can be tried again", async () => {
      api("form.import").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] Event not found")
      );
      const page = await openPreview(number, colour);
      click(box("Colour"));

      await press(ADD);

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain("Event not found");
      expect(alert.textContent).not.toContain("[form]");
      expect(page.router.state.location.pathname).toBe(ADDRESS);
      expect(isTicked(box("Student number"))).toBe(true);
      expect(isTicked(box("Colour"))).toBe(false);
      expect(toast.success).not.toHaveBeenCalled();

      await waitFor(() => {
        expect(isDisabled(button(ADD))).toBe(false);
      });
      await press(ADD);

      await expectBackOnForm(page);
      expect(api("form.import")).toHaveBeenCalledTimes(2);
    });
  });

  describe("the form's description", () => {
    const eventOptions = () =>
      orpc.event.get.queryOptions({ input: { eventId: EVENT_ID } });

    const serveEvent = (formMessage: string | undefined) => {
      api("event.get").mockResolvedValue(eventFixture({ formMessage }));
    };

    const expectSent = async (sent: { items: object[]; message?: string }) => {
      await waitFor(() => {
        expect(api("form.import")).toHaveBeenCalledExactlyOnceWith({
          eventId: EVENT_ID,
          title: "Club sign-up",
          ...sent,
        });
      });
    };

    it("is offered above the questions, described by its text", async () => {
      await openDescribed(WELCOME, number, colour);

      expect(screen.getAllByRole("checkbox")).toEqual([
        box(FORM_MESSAGE),
        box("Student number"),
        box("Colour"),
      ]);
      getMessage(WELCOME);
      expect(
        descriptions(box(FORM_MESSAGE))
          .map(({ textContent }) => textContent)
          .join(" ")
      ).toContain(WELCOME);
      expect(screen.queryByRole("list", { name: "Left out" })).toBeNull();
    });

    it("is shown as guests see it, with no link that can be used", async () => {
      await openDescribed(
        "**Bring** your [card](https://example.com/card)",
        number
      );

      const shown = getMessage("Bring your card");
      expect(shown.querySelector("strong")?.textContent).toBe("Bring");
      expect(
        [...document.querySelectorAll('a[href^="https://example.com"]')].filter(
          (link) => link.closest("[inert], [hidden]") === null
        )
      ).toEqual([]);
    });

    it.each([
      ["there is none", ""],
      ["an older API does not send it", undefined],
    ])(
      "starts ticked when the event's own message is empty: %s",
      async (_case, current) => {
        serveEvent(current);

        await openDescribed(WELCOME, number);

        expect(isTicked(box(FORM_MESSAGE))).toBe(true);
        expect(pageText()).not.toContain(REPLACES);
      }
    );

    it("starts unticked, with a warning, when the event has a message", async () => {
      serveEvent("Old message");

      await openDescribed(WELCOME, number);

      expect(isTicked(box(FORM_MESSAGE))).toBe(false);
      expect(isTicked(box("Student number"))).toBe(true);
      expect(pageText()).toContain(REPLACES);
    });

    it("starts unticked, with the warning, when the event cannot be loaded", async () => {
      api("event.get").mockRejectedValue(new TypeError("Failed to fetch"));

      await openDescribed(WELCOME, number);

      expect(isTicked(box(FORM_MESSAGE))).toBe(false);
      expect(pageText()).toContain(REPLACES);
    });

    it("waits for the event, which a form without one does not", async () => {
      const event = Promise.withResolvers<ReturnType<typeof eventFixture>>();
      api("event.get").mockReturnValue(event.promise);
      await openPreview(number);
      expect(isDisabled(button(ADD))).toBe(false);
      expect(screen.queryByRole("checkbox", { name: FORM_MESSAGE })).toBeNull();
      serveDescribed(WELCOME, colour);

      await press(ANOTHER);
      await pick("picked-2");
      await waitFor(() => {
        expect(lastRead()).toBe(
          "https://forms.googleapis.com/v1/forms/picked-2"
        );
      });
      await settle();

      expect(document.querySelector("[data-slot=spinner]")).not.toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(screen.queryByRole("button", { name: ADD })).toBeNull();

      event.resolve(eventFixture({ formMessage: "Old message" }));

      await screen.findByRole("checkbox", { name: FORM_MESSAGE });
      expect(isTicked(box(FORM_MESSAGE))).toBe(false);
      expect(isTicked(box("Colour"))).toBe(true);
    });

    it.each<[string, () => void, string, boolean]>([
      ["gains a message", () => serveEvent(""), "Newer", true],
      ["loses its message", () => serveEvent("Old message"), "", false],
      [
        "loads after failing",
        () =>
          api("event.get").mockRejectedValue(new TypeError("Failed to fetch")),
        "",
        false,
      ],
    ])(
      "keeps its tick when the event later %s",
      async (_case, serveFirst, later, ticked) => {
        serveFirst();
        const { queryClient } = await openDescribed(WELCOME, number);
        expect(isTicked(box(FORM_MESSAGE))).toBe(ticked);
        serveEvent(later);

        await queryClient.fetchQuery({ ...eventOptions(), staleTime: 0 });
        await settle();

        expect(isTicked(box(FORM_MESSAGE))).toBe(ticked);
      }
    );

    it("is sent, trimmed, with the ticked questions", async () => {
      const page = await openDescribed(` ${WELCOME}\n`, number, colour);
      click(box("Student number"));

      await press(ADD);

      await expectSent({ items: [COLOUR], message: WELCOME });
      await expectBackOnForm(page);
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Questions added");
    });

    it("is not sent when unticked", async () => {
      const page = await openDescribed(WELCOME, number);
      click(box(FORM_MESSAGE));

      await press(ADD);

      await expectSent({ items: [NUMBER] });
      await expectBackOnForm(page);
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Questions added");
    });

    it("can be added alone", async () => {
      const page = await openDescribed(WELCOME, number);
      click(box("Student number"));
      expect(isDisabled(button(ADD))).toBe(false);
      click(box(FORM_MESSAGE));
      expect(isDisabled(button(ADD))).toBe(true);
      click(box(FORM_MESSAGE));

      await press(ADD);

      await expectSent({ items: [], message: WELCOME });
      await expectBackOnForm(page);
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Message added");
    });

    it("can be added from a form with no questions to import", async () => {
      const page = await openDescribed(WELCOME, logo);

      screen.getByText(EMPTY);
      screen.getByRole("list", { name: "Left out" });
      expect(screen.getAllByRole("checkbox")).toEqual([box(FORM_MESSAGE)]);

      await press(ADD);

      await expectSent({ items: [], message: WELCOME });
      await expectBackOnForm(page);
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Message added");
    });

    it("refreshes the event and the form once it is saved", async () => {
      serveEvent("Old message");
      api("form.import").mockImplementation(({ message }) => {
        serveEvent(message);

        return Promise.resolve([]);
      });
      const page = await openDescribed(WELCOME, number);
      const formOptions = orpc.form.get.queryOptions({
        input: { eventId: EVENT_ID },
      });
      // These stand in for a screen that shows both.
      const stopWatching = [
        new QueryObserver(page.queryClient, eventOptions()).subscribe(
          () => undefined
        ),
        new QueryObserver(page.queryClient, formOptions).subscribe(
          () => undefined
        ),
      ];
      await waitFor(() => {
        expect(page.queryClient.getQueryData(formOptions.queryKey)).toEqual([]);
      });
      const formReads = api("form.get").mock.calls.length;
      click(box(FORM_MESSAGE));

      await press(ADD);

      await expectBackOnForm(page);
      await waitFor(() => {
        expect(
          page.queryClient.getQueryData(eventOptions().queryKey)
        ).toMatchObject({ formMessage: WELCOME });
      });
      expect(api("form.get").mock.calls.length).toBeGreaterThan(formReads);
      for (const stop of stopWatching) {
        stop();
      }
    });
  });
});
