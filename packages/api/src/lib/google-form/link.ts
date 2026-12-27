import { isPlainHttps, parseLink } from "../form-import/link";

const SHORT_HOST = "forms.gle";
const DOCS_HOST = "docs.google.com";

const SHORT_PATH = /^\/[^/]+$/u;
// "/d/e/" starts a public ID, so "e" alone is never one.
const FORM_PATH =
  /^(?:\/a\/[^/]+)?\/forms(?:\/u\/\d+)?\/d\/(?:e\/[^/]+|(?!e(?:\/|$))[^/]+)(?:\/(?:viewform)?)?$/u;

export const isGoogleHost = ({ hostname }: URL): boolean =>
  hostname === SHORT_HOST || hostname === DOCS_HOST;

// Safe to fetch: Google Forms itself, over https.
export const isFormsAddress = (url: URL): boolean => {
  if (!isPlainHttps(url)) {
    return false;
  }

  return (
    url.hostname === SHORT_HOST ||
    (url.hostname === DOCS_HOST && url.pathname.includes("/forms/"))
  );
};

// The address guests fill a form in at, or null when the link is anything else.
export const parseFormLink = (link: string): URL | null => {
  const url = parseLink(link);

  if (url === null || !isFormsAddress(url)) {
    return null;
  }

  const path = url.hostname === SHORT_HOST ? SHORT_PATH : FORM_PATH;

  return path.test(url.pathname) ? url : null;
};
