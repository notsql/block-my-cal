const HOSTS = new Set([
  "forms.office.com",
  "forms.cloud.microsoft",
  "forms.microsoft.com",
]);

const SCHEME = /^[a-z][a-z\d+.-]*:\/\//iu;
const SHORT_PATH = /^\/[reg]\/[^/]+\/?$/iu;
const RESPONSE_PATH = "/pages/responsepage.aspx";
const FORM_API_PATH = "/formapi/";

export const isListedHost = ({ hostname }: URL): boolean => HOSTS.has(hostname);

// Safe to fetch: Microsoft Forms itself, over https.
export const isFormsAddress = (url: URL): boolean =>
  isListedHost(url) &&
  url.protocol === "https:" &&
  url.port === "" &&
  url.username === "" &&
  url.password === "";

// The address guests fill a form in at, or null when the link is anything else.
export const parseFormLink = (link: string): URL | null => {
  const url = URL.parse(SCHEME.test(link) ? link : `https://${link}`);

  if (url === null || !isFormsAddress(url)) {
    return null;
  }

  const isResponsePage =
    url.pathname.toLowerCase() === RESPONSE_PATH &&
    Boolean(url.searchParams.get("id"));

  return isResponsePage || SHORT_PATH.test(url.pathname) ? url : null;
};

// The address of a form's JSON, as its page gives it, or null when it is not one to fetch.
export const parseFormAddress = (address: string): URL | null => {
  const url = URL.parse(address);

  if (url === null || !isFormsAddress(url)) {
    return null;
  }

  return url.pathname.startsWith(FORM_API_PATH) ? url : null;
};
