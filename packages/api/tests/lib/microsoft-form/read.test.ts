import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readMicrosoftForm } from "../../../src/lib/microsoft-form/read";
import {
  ESCAPED_FORM_ADDRESS,
  FORM_ADDRESS,
  formError,
  formPage,
  microsoftForm,
  microsoftQuestion,
  RESPONSE_PAGE,
  redirectTo,
  SHORT_LINK,
  stubInternet,
} from "../../helpers/microsoft-form";

const BAD_LINK = {
  code: "BAD_REQUEST",
  message:
    "[form] Paste the link people use to fill in the form, like https://forms.office.com/r/…",
};
const NOT_FOUND = {
  code: "NOT_FOUND",
  message: "[form] We couldn't find that form. Check the link and try again.",
};
const CLOSED = {
  code: "CONFLICT",
  message:
    "[form] This form is closed, so Microsoft won't show its questions. Reopen it, then try again.",
};
const PRIVATE = {
  code: "FORBIDDEN",
  message:
    "[form] Only some people can open this form. In Microsoft Forms, let anyone respond, then try again.",
};
const UNREADABLE = {
  code: "BAD_GATEWAY",
  message: "[form] We couldn't read that form from Microsoft. Try again later.",
};

const FORM = microsoftForm([microsoftQuestion("TextField", "Year")]);
const IMPORTED = {
  items: [{ kind: "short_text", label: "Year" }],
  message: "",
  skipped: [],
  title: "Club sign-up",
};
const OUR_NAME = /notcal|bmc/iu;
const ELSEWHERE = "https://login.example.com/common/oauth2/authorize";

describe("readMicrosoftForm", () => {
  let internet: ReturnType<typeof stubInternet>;

  const step = (index: number) =>
    `https://forms.cloud.microsoft/r/step-${index}`;

  // The short link leads to the form's page after this many redirects.
  const serveRedirects = (count: number) => {
    internet.answer(SHORT_LINK, () => redirectTo(step(1)));
    for (let index = 1; index < count; index += 1) {
      internet.answer(step(index), () => redirectTo(step(index + 1)));
    }
    internet.answer(step(count), () => formPage(ESCAPED_FORM_ADDRESS));
  };

  beforeEach(() => {
    internet = stubInternet();
    internet.serveForm(FORM);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe("the link", () => {
    it.each([
      "https://forms.office.com/r/AbC123xyZ9",
      "https://forms.cloud.microsoft/r/AbC123xyZ9",
      "https://forms.microsoft.com/r/AbC123xyZ9",
      "https://forms.office.com/e/AbC123xyZ9",
      "https://forms.office.com/g/AbC123xyZ9",
      "https://forms.office.com/R/AbC123xyZ9",
      "https://forms.office.com/r/AbC123xyZ9?origin=lprLink",
      "https://forms.office.com/Pages/ResponsePage.aspx?id=form-1",
      "https://forms.office.com/pages/responsepage.aspx?lang=en&id=form-1",
    ])("can be %s", async (link) => {
      internet.answer(link, () => formPage(ESCAPED_FORM_ADDRESS));

      expect(await readMicrosoftForm(link)).toMatchObject(IMPORTED);
      expect(internet.urls()[0]).toBe(link);
    });

    it("can come without https://", async () => {
      expect(
        await readMicrosoftForm("forms.office.com/r/AbC123xyZ9")
      ).toMatchObject(IMPORTED);
      expect(internet.urls()[0]).toBe(SHORT_LINK);
    });

    it.each([
      "not a link",
      "http://forms.office.com/r/AbC123xyZ9",
      "ftp://forms.office.com/r/AbC123xyZ9",
      "https://forms.office.com:8443/r/AbC123xyZ9",
      "forms.office.com:8443/r/AbC123xyZ9",
      "https://ada@forms.office.com/r/AbC123xyZ9",
      "https://ada:secret@forms.office.com/r/AbC123xyZ9",
      "https://forms.office.com@example.com/r/AbC123xyZ9",
      "https://forms.office.com.example.com/r/AbC123xyZ9",
      "https://evil.forms.office.com/r/AbC123xyZ9",
      "https://forms.office.com./r/AbC123xyZ9",
      "https://example.com/r/AbC123xyZ9",
      "https://docs.google.com/forms/d/e/form-1/viewform",
      "https://127.0.0.1/r/AbC123xyZ9",
      "https://forms.office.com",
      "https://forms.office.com/r/",
      "https://forms.office.com/x/AbC123xyZ9",
      "https://forms.office.com/Pages/ResponsePage.aspx",
      "https://forms.office.com/Pages/ResponsePage.aspx?form=form-1",
      "https://forms.office.com/Pages/DesignPageV2.aspx?id=form-1",
      "https://forms.office.com/formapi/api/form-1",
    ])("is refused, with nothing fetched, when it is %s", async (link) => {
      await expect(readMicrosoftForm(link)).rejects.toMatchObject(BAD_LINK);
      expect(internet.fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("the requests", () => {
    it("go to the link, the form's page, then the form it names", async () => {
      expect(await readMicrosoftForm(SHORT_LINK)).toMatchObject(IMPORTED);

      expect(internet.urls()).toEqual([
        SHORT_LINK,
        RESPONSE_PAGE,
        new URL(FORM_ADDRESS).href,
      ]);
    });

    it("are anonymous, and never follow a redirect by themselves", async () => {
      internet.answer(SHORT_LINK, () => {
        const response = redirectTo(RESPONSE_PAGE);
        response.headers.append("Set-Cookie", "visitor=1; Path=/");
        return response;
      });
      internet.answer(RESPONSE_PAGE, () => {
        const response = formPage(ESCAPED_FORM_ADDRESS);
        response.headers.append("Set-Cookie", "session=2; Path=/");
        return response;
      });

      await readMicrosoftForm(SHORT_LINK);

      expect(internet.requests).toHaveLength(3);
      for (const request of internet.requests) {
        expect(request.method).toBe("GET");
        expect(request.redirect).not.toBe("follow");
        for (const name of ["authorization", "cookie", "referer", "origin"]) {
          expect(request.headers.get(name)).toBeNull();
        }
        expect(JSON.stringify([...request.headers])).not.toMatch(OUR_NAME);
      }
    });

    it("use the address as JSON reads it", async () => {
      const address =
        "https://forms.office.com/formapi/api/t/light/runtimeForms('a')?x=1&y=2";
      internet.answer(RESPONSE_PAGE, () =>
        formPage(
          String.raw`https://forms.office.com/formapi/api/t/light/runtimeForms(\u0027a\u0027)?x=1\u0026y=2`
        )
      );
      internet.answer(address, () => Response.json(FORM));

      expect(await readMicrosoftForm(SHORT_LINK)).toMatchObject(IMPORTED);
      expect(internet.urls().at(-1)).toBe(new URL(address).href);
    });
  });

  describe("redirects", () => {
    it.each([301, 302, 303, 307, 308])("are followed on %i", async (status) => {
      internet.answer(SHORT_LINK, () => redirectTo(RESPONSE_PAGE, status));

      expect(await readMicrosoftForm(SHORT_LINK)).toMatchObject(IMPORTED);
    });

    it("can be relative", async () => {
      internet.answer(SHORT_LINK, () =>
        redirectTo("/Pages/ResponsePage.aspx?id=form-1")
      );
      internet.answer(
        "https://forms.office.com/Pages/ResponsePage.aspx?id=form-1",
        () => formPage(ESCAPED_FORM_ADDRESS)
      );

      expect(await readMicrosoftForm(SHORT_LINK)).toMatchObject(IMPORTED);
    });

    it("are followed 5 times", async () => {
      serveRedirects(5);

      expect(await readMicrosoftForm(SHORT_LINK)).toMatchObject(IMPORTED);
    });

    it("are not followed a sixth time", async () => {
      serveRedirects(6);

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
        UNREADABLE
      );
      expect(internet.urls()).toEqual([
        SHORT_LINK,
        ...[1, 2, 3, 4, 5].map(step),
      ]);
    });

    it.each([
      ELSEWHERE,
      "https://forms.office.com.example.com/r/a",
      "https://10.0.0.1/",
    ])("to %s are not followed", async (elsewhere) => {
      internet.answer(SHORT_LINK, () => redirectTo(elsewhere));
      internet.answer(elsewhere, () => formPage(ESCAPED_FORM_ADDRESS));

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
        PRIVATE
      );
      expect(internet.urls()).toEqual([SHORT_LINK]);
    });

    it("to a listed host without https are not followed", async () => {
      const insecure = "http://forms.cloud.microsoft/r/a";
      internet.answer(SHORT_LINK, () => redirectTo(insecure));
      internet.answer(insecure, () => formPage(ESCAPED_FORM_ADDRESS));

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toThrow("[form] ");
      expect(internet.urls()).toEqual([SHORT_LINK]);
    });

    it("elsewhere are not followed from the form's address either", async () => {
      internet.answer(FORM_ADDRESS, () => redirectTo(ELSEWHERE));
      internet.answer(ELSEWHERE, () => Response.json(FORM));

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
        PRIVATE
      );
      expect(internet.urls()).not.toContain(ELSEWHERE);
    });
  });

  it.each([
    "http://forms.cloud.microsoft/formapi/api/form-1",
    "https://example.com/formapi/api/form-1",
    "https://forms.office.com.example.com/formapi/api/form-1",
    "https://forms.cloud.microsoft/other/api/form-1",
    "https://forms.cloud.microsoft/formapi/../other/form-1",
    "/formapi/api/form-1",
  ])("never fetches a form's address of %s", async (address) => {
    internet.answer(RESPONSE_PAGE, () => formPage(address));

    await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
      UNREADABLE
    );
    expect(internet.urls()).toEqual([SHORT_LINK, RESPONSE_PAGE]);
  });

  describe("a form that does not exist", () => {
    it.each(["/PageNotFound.aspx", "/pagenotfound.aspx?x=1"])(
      "is told by a redirect to %s",
      async (path) => {
        const page = `https://forms.cloud.microsoft${path}`;
        internet.answer(SHORT_LINK, () => redirectTo(page));
        internet.answer(page, () => formPage());

        await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
          NOT_FOUND
        );
      }
    );
  });

  describe.each([
    ["the form's page", RESPONSE_PAGE],
    ["the form", FORM_ADDRESS],
  ])("when %s", (_case, address) => {
    it.each([
      [404, NOT_FOUND],
      [401, PRIVATE],
      [403, PRIVATE],
      [400, UNREADABLE],
      [429, UNREADABLE],
      [500, UNREADABLE],
      [503, UNREADABLE],
    ])("answers %i, says why", async (status, expected) => {
      internet.answer(address, () => new Response("No", { status }));

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
        expected
      );
    });

    it("cannot be reached, says so", async () => {
      internet.answer(address, () => {
        throw new TypeError("fetch failed");
      });

      await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
        UNREADABLE
      );
    });
  });

  it.each([
    ["1001", 400, NOT_FOUND],
    ["1001", 403, NOT_FOUND],
    ["5000", 400, CLOSED],
    ["5000", 403, CLOSED],
    ["5003", 400, CLOSED],
    ["5003", 403, CLOSED],
    ["9999", 403, PRIVATE],
    ["9999", 400, UNREADABLE],
  ])("reads Microsoft's error %s with a %i", async (code, status, expected) => {
    internet.answer(FORM_ADDRESS, () => formError(code, status));

    await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(expected);
  });

  it.each<[string, string, () => Response]>([
    ["a page that names no form", RESPONSE_PAGE, () => formPage()],
    [
      "a redirect to nowhere",
      SHORT_LINK,
      () => new Response(null, { status: 302 }),
    ],
    [
      "a form that is not JSON",
      FORM_ADDRESS,
      () => new Response("<html></html>"),
    ],
    [
      "JSON that is not a form",
      FORM_ADDRESS,
      () => Response.json({ title: "Club sign-up" }),
    ],
  ])("cannot read %s", async (_case, address, respond) => {
    internet.answer(address, respond);

    await expect(readMicrosoftForm(SHORT_LINK)).rejects.toMatchObject(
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
    // The page takes 6 seconds, and the form never answers.
    internet.fetchMock.mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      const signal = init?.signal ?? request.signal;
      const { promise, reject, resolve } = Promise.withResolvers<Response>();
      signal.addEventListener("abort", () => {
        reject(signal.reason);
      });
      if (request.url === SHORT_LINK) {
        setTimeout(() => {
          resolve(formPage(ESCAPED_FORM_ADDRESS));
        }, 6000);
      }

      return await promise;
    });
    const settled = vi.fn();
    const reading = readMicrosoftForm(SHORT_LINK).then(settled, settled);

    await vi.advanceTimersByTimeAsync(9900);
    expect(internet.fetchMock).toHaveBeenCalledTimes(2);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);
    expect(settled).toHaveBeenCalledOnce();
    await reading;
    expect(settled.mock.calls[0]?.[0]).toMatchObject(UNREADABLE);
  });
});
