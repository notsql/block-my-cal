import { redirectTo, stubInternet } from "./microsoft-form";

export const GOOGLE_SHORT_LINK = "https://forms.gle/AbC123xyZ9";
export const GOOGLE_FORM_PAGE =
  "https://docs.google.com/forms/d/e/form-1/viewform";

const TITLE_PLACE = 8;
const COLUMN_COUNT = 11;

// A public form's data as Google puts it in its page: lists read by position.
export const googleForm = (
  items: unknown,
  {
    description = null,
    documentTitle = "Sign-up (copy)",
    title = "Club sign-up",
  }: {
    description?: string | null;
    documentTitle?: string | null;
    title?: string | null;
  } = {}
): unknown[] => {
  const form: unknown[] = Array.from({ length: TITLE_PLACE + 1 }, () => null);
  form[0] = description;
  form[1] = items;
  form[TITLE_PLACE] = title;

  return [null, form, "/forms", documentTitle, null, null, null, ""];
};

export const googleItem = (
  type: number,
  title: string | null | undefined,
  entries: unknown = null,
  description: string | null = null
): unknown[] => [1_236_857_849, title, description, type, entries];

export const entry = (
  choices: unknown = null,
  {
    labels = null,
    required = 0,
    validation = null,
  }: { labels?: unknown; required?: number | null; validation?: unknown } = {}
): unknown[] => [1_583_113_208, choices, required, labels, validation];

export const options = (...texts: string[]): unknown[][] =>
  texts.map((text) => [text, null, null, null, 0]);

export const OTHER_OPTION = ["", null, null, null, 1];

// One row of a grid, which says at position 11 whether it takes several answers.
export const gridRow = (
  label: string | null,
  columns: unknown,
  { required = 0, several = 0 }: { required?: number; several?: number } = {}
): unknown[] => [
  ...entry(columns, { labels: label === null ? null : [label], required }),
  ...Array.from({ length: COLUMN_COUNT - 5 }, () => null),
  [several],
];

const htmlPage = (script: string): Response =>
  new Response(
    `<!DOCTYPE html><html><head><title>Club sign-up</title></head><body><script nonce="abc">var OTHER_DATA_ = [1];</script><script type="text/javascript" nonce="abc">${script}</script><script>var LATER_ = [2];</script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );

// The page guests get. Google escapes every "<" in the data.
export const googlePage = (data: unknown): Response =>
  htmlPage(
    `var FB_PUBLIC_LOAD_DATA_ = ${JSON.stringify(data).replaceAll("<", String.raw`\u003c`)};`
  );

export const googlePageWithScript = htmlPage;

// The internet with a form behind its short link and its own address, as Google serves it.
export const stubGoogle = (data: unknown) => {
  const internet = stubInternet();
  internet.answer(GOOGLE_SHORT_LINK, () =>
    redirectTo(`${GOOGLE_FORM_PAGE}?usp=send_form`)
  );
  internet.answer(`${GOOGLE_FORM_PAGE}?usp=send_form`, () => googlePage(data));
  internet.answer(GOOGLE_FORM_PAGE, () => googlePage(data));

  return internet;
};
