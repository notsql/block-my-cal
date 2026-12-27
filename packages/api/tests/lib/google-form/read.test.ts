import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readGoogleForm } from "../../../src/lib/google-form/read";
import {
  entry,
  GOOGLE_FORM_PAGE,
  GOOGLE_SHORT_LINK,
  googleForm,
  googleItem,
  googlePage,
  googlePageWithScript,
  stubGoogle,
} from "../../helpers/google-form";
import { redirectTo } from "../../helpers/microsoft-form";

const NOT_FOUND = {
  code: "NOT_FOUND",
  message: "[form] We couldn't find that form. Check the link and try again.",
};
const CLOSED = {
  code: "CONFLICT",
  message:
    "[form] This form is closed, so Google won't show its questions. Reopen it, or choose it from Google Drive.",
};
const PRIVATE = {
  code: "FORBIDDEN",
  message:
    "[form] Only some people can open this form. Let anyone with the link respond, or choose it from Google Drive.",
};
const UNREADABLE = {
  code: "BAD_GATEWAY",
  message:
    "[form] We couldn't read that form from Google. Try again later, or choose it from Google Drive.",
};

const DATA = googleForm([googleItem(0, "Year", [entry()])]);
const IMPORTED = {
  items: [
    {
      description: "",
      kind: "short_text",
      label: "Year",
      options: [],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: false,
    },
  ],
  message: "",
  skipped: [],
  title: "Club sign-up",
};
const OUR_NAME = /notcal|bmc/iu;
const SIGN_IN = "https://accounts.google.com/v3/signin/identifier?continue=x";

describe("readGoogleForm", () => {
  let internet: ReturnType<typeof stubGoogle>;

  const step = (index: number) =>
    `https://docs.google.com/forms/d/e/step-${index}/viewform`;

  // The short link leads to the form's page after this many redirects.
  const serveRedirects = (count: number) => {
    internet.answer(GOOGLE_SHORT_LINK, () => redirectTo(step(1)));
    for (let index = 1; index < count; index += 1) {
      internet.answer(step(index), () => redirectTo(step(index + 1)));
    }
    internet.answer(step(count), () => googlePage(DATA));
  };

  beforeEach(() => {
    internet = stubGoogle(DATA);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("reads the form out of the page the link leads to", async () => {
    expect(await readGoogleForm(GOOGLE_SHORT_LINK)).toEqual(IMPORTED);
    expect(internet.urls()).toEqual([
      GOOGLE_SHORT_LINK,
      `${GOOGLE_FORM_PAGE}?usp=send_form`,
    ]);
  });

  it("is anonymous, and never lets a redirect be followed for it", async () => {
    internet.answer(GOOGLE_SHORT_LINK, () => {
      const response = redirectTo(GOOGLE_FORM_PAGE);
      response.headers.append("Set-Cookie", "visitor=1; Path=/");
      return response;
    });

    await readGoogleForm(GOOGLE_SHORT_LINK);

    expect(internet.requests).toHaveLength(2);
    for (const request of internet.requests) {
      expect(request.method).toBe("GET");
      expect(request.redirect).not.toBe("follow");
      for (const name of ["authorization", "cookie", "referer", "origin"]) {
        expect(request.headers.get(name)).toBeNull();
      }
      expect(JSON.stringify([...request.headers])).not.toMatch(OUR_NAME);
    }
  });

  it("is not misled by text in the form that looks like the data's end", async () => {
    const title = 'Pick ]; or </script> or "];';
    internet.answer(GOOGLE_FORM_PAGE, () =>
      googlePage(googleForm([googleItem(1, title, [entry()])]))
    );

    expect(await readGoogleForm(GOOGLE_FORM_PAGE)).toMatchObject({
      items: [{ kind: "long_text", label: title }],
    });
  });

  it("finds data that runs over several lines", async () => {
    internet.answer(GOOGLE_FORM_PAGE, () =>
      googlePageWithScript(
        `var FB_PUBLIC_LOAD_DATA_ = ${JSON.stringify(DATA, null, 1)};`
      )
    );

    expect(await readGoogleForm(GOOGLE_FORM_PAGE)).toEqual(IMPORTED);
  });

  describe("redirects", () => {
    it.each([301, 302, 303, 307, 308])("are followed on %i", async (status) => {
      internet.answer(GOOGLE_SHORT_LINK, () =>
        redirectTo(GOOGLE_FORM_PAGE, status)
      );

      expect(await readGoogleForm(GOOGLE_SHORT_LINK)).toEqual(IMPORTED);
    });

    it.each([
      "https://forms.gle/Other12345",
      "https://docs.google.com/forms/u/0/d/e/form-1/viewform",
      "https://docs.google.com/a/example.org/forms/d/e/form-1/viewform",
    ])("can lead to %s", async (target) => {
      internet.answer(GOOGLE_SHORT_LINK, () => redirectTo(target));
      internet.answer(target, () => googlePage(DATA));

      expect(await readGoogleForm(GOOGLE_SHORT_LINK)).toEqual(IMPORTED);
    });

    it("can be relative", async () => {
      internet.answer(step(1), () =>
        redirectTo("/forms/d/e/form-1/viewform?usp=send_form")
      );

      expect(await readGoogleForm(step(1))).toEqual(IMPORTED);
    });

    it("are followed 5 times", async () => {
      serveRedirects(5);

      expect(await readGoogleForm(GOOGLE_SHORT_LINK)).toEqual(IMPORTED);
    });

    it("are not followed a sixth time", async () => {
      serveRedirects(6);

      await expect(readGoogleForm(GOOGLE_SHORT_LINK)).rejects.toMatchObject(
        UNREADABLE
      );
      expect(internet.urls()).toEqual([
        GOOGLE_SHORT_LINK,
        ...[1, 2, 3, 4, 5].map(step),
      ]);
    });

    it.each<[string, string, object]>([
      ["to Google's sign-in", SIGN_IN, PRIVATE],
      ["to another host", "https://example.com/forms/d/e/form-1", PRIVATE],
      [
        "to a host that only looks like Google's",
        "https://docs.google.com.example.com/forms/d/e/form-1/viewform",
        PRIVATE,
      ],
      ["to Microsoft Forms", "https://forms.office.com/r/AbC123xyZ9", PRIVATE],
      [
        "without https",
        "http://docs.google.com/forms/d/e/form-1/viewform",
        UNREADABLE,
      ],
      [
        "to something else on Google Docs",
        "https://docs.google.com/document/d/form-1/view",
        UNREADABLE,
      ],
    ])("%s are not followed", async (_case, target, expected) => {
      internet.answer(GOOGLE_SHORT_LINK, () => redirectTo(target));
      internet.answer(target, () => googlePage(DATA));

      await expect(readGoogleForm(GOOGLE_SHORT_LINK)).rejects.toMatchObject(
        expected
      );
      expect(internet.urls()).toEqual([GOOGLE_SHORT_LINK]);
    });

    it.each(["", "?usp=send_form"])(
      "to /closedform%s mean that the form is closed",
      async (query) => {
        const page = `https://docs.google.com/forms/d/e/form-1/closedform${query}`;
        internet.answer(GOOGLE_FORM_PAGE, () => redirectTo(page));
        internet.answer(page, () => googlePageWithScript(""));

        await expect(readGoogleForm(GOOGLE_FORM_PAGE)).rejects.toMatchObject(
          CLOSED
        );
      }
    );
  });

  describe.each([
    ["the link", GOOGLE_SHORT_LINK],
    ["the page it leads to", `${GOOGLE_FORM_PAGE}?usp=send_form`],
  ])("when %s", (_case, address) => {
    it.each([
      [404, NOT_FOUND],
      [401, PRIVATE],
      [403, PRIVATE],
      [400, UNREADABLE],
      [410, UNREADABLE],
      [429, UNREADABLE],
      [500, UNREADABLE],
      [503, UNREADABLE],
    ])("answers %i, says why", async (status, expected) => {
      internet.answer(address, () => new Response("No", { status }));

      await expect(readGoogleForm(GOOGLE_SHORT_LINK)).rejects.toMatchObject(
        expected
      );
    });

    it("cannot be reached, says so", async () => {
      internet.answer(address, () => {
        throw new TypeError("fetch failed");
      });

      await expect(readGoogleForm(GOOGLE_SHORT_LINK)).rejects.toMatchObject(
        UNREADABLE
      );
    });
  });

  it.each<[string, () => Response]>([
    ["a page without the data", () => googlePageWithScript("var OTHER = [];")],
    ["an empty page", () => new Response("")],
    [
      "data that is broken JSON",
      () => googlePageWithScript('var FB_PUBLIC_LOAD_DATA_ = [null,["a",];'),
    ],
    ["data that is not a form", () => googlePage([null, null, "/forms"])],
    ["a redirect to nowhere", () => new Response(null, { status: 302 })],
  ])("cannot read %s", async (_case, respond) => {
    internet.answer(GOOGLE_FORM_PAGE, respond);

    await expect(readGoogleForm(GOOGLE_FORM_PAGE)).rejects.toMatchObject(
      UNREADABLE
    );
  });

  it("gives up 10 seconds after it started, over all its requests", async () => {
    vi.useFakeTimers();
    // Node's own version does not run on the fake clock.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((delay) => {
      const controller = new AbortController();
      setTimeout(() => {
        controller.abort(new DOMException("Timed out", "TimeoutError"));
      }, delay);
      return controller.signal;
    });
    // The short link takes 6 seconds, and the page never answers.
    internet.fetchMock.mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      const signal = init?.signal ?? request.signal;
      const { promise, reject, resolve } = Promise.withResolvers<Response>();
      signal.addEventListener("abort", () => {
        reject(signal.reason);
      });
      if (request.url === GOOGLE_SHORT_LINK) {
        setTimeout(() => {
          resolve(redirectTo(GOOGLE_FORM_PAGE));
        }, 6000);
      }

      return await promise;
    });
    const settled = vi.fn();
    const reading = readGoogleForm(GOOGLE_SHORT_LINK).then(settled, settled);

    await vi.advanceTimersByTimeAsync(9900);
    expect(internet.fetchMock).toHaveBeenCalledTimes(2);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);
    expect(settled).toHaveBeenCalledOnce();
    await reading;
    expect(settled.mock.calls[0]?.[0]).toMatchObject(UNREADABLE);
  });
});
