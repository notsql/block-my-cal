import type { Mock } from "vitest";
import { vi } from "vitest";

export const SHORT_LINK = "https://forms.office.com/r/AbC123xyZ9";
export const RESPONSE_PAGE =
  "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=form-1";

// The form's address as the page holds it, inside a JSON string.
export const ESCAPED_FORM_ADDRESS = String.raw`https://forms.cloud.microsoft/formapi/api/tenant-1/users/owner-1/light/runtimeForms(\u0027form-1\u0027)?$expand=questions($expand=choices)`;
export const FORM_ADDRESS =
  "https://forms.cloud.microsoft/formapi/api/tenant-1/users/owner-1/light/runtimeForms('form-1')?$expand=questions($expand=choices)";

export const microsoftForm = (questions: object[] = [], form: object = {}) => ({
  title: "Club sign-up",
  description: null,
  questions,
  descriptiveQuestions: [],
  ...form,
});

// Microsoft keeps a question's settings as JSON inside its JSON.
export const microsoftQuestion = (
  type: string,
  title: string | null | undefined,
  info: object | null = {},
  rest: object = {}
) => ({
  id: "r1",
  order: 1_000_500,
  type: `Question.${type}`,
  title,
  subtitle: null,
  required: false,
  groupId: null,
  questionInfo: info === null ? null : JSON.stringify(info),
  choices: [],
  ...rest,
});

export const microsoftSection = (title: string | null, rest: object = {}) =>
  microsoftQuestion("ColumnGroup", title, null, { id: "s1", ...rest });

export const choices = (...descriptions: string[]) => ({
  Choices: descriptions.map((Description) => ({ Description })),
});

// The page guests get. Without an address, one that does not say where the form is.
export const formPage = (address?: string): Response => {
  const prefetch =
    address === undefined ? "" : `"prefetchFormUrl":"${address}",`;

  return new Response(
    `<!DOCTYPE html><html><head><title>Fill | Form</title><script type="text/javascript">window.OfficeFormServerInfo = {"serverInfo":{"serverBuild":"16.0"},${prefetch}"locale":"en-US"};</script></head><body><div id="form-container"></div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
};

export const redirectTo = (location: string, status = 302): Response =>
  new Response(null, { status, headers: { Location: location } });

export const formError = (code: string, status: number): Response =>
  Response.json(
    { error: { code, message: "This form is unavailable." } },
    { status }
  );

type Answer = () => Promise<Response> | Response;

// Stands in for the internet. An address with no answer cannot be reached. Undone by
// vi.unstubAllGlobals().
export const stubInternet = () => {
  const answers = new Map<string, Answer>();
  const requests: Request[] = [];
  const fetchMock: Mock<typeof fetch> = vi.fn(async (input, init) => {
    const request = new Request(input, init);
    requests.push(request);
    const answer = answers.get(request.url);

    if (answer === undefined) {
      throw new TypeError("fetch failed");
    }

    return await answer();
  });
  vi.stubGlobal("fetch", fetchMock);

  const answer = (url: string, respond: Answer) => {
    answers.set(new URL(url).href, respond);
  };

  return {
    answer,
    fetchMock,
    requests,
    // A form behind its short link, as Microsoft serves it.
    serveForm: (form: unknown) => {
      answer(SHORT_LINK, () => redirectTo(RESPONSE_PAGE));
      answer(RESPONSE_PAGE, () => formPage(ESCAPED_FORM_ADDRESS));
      answer(FORM_ADDRESS, () => Response.json(form));
    },
    urls: () => requests.map(({ url }) => url),
  };
};
