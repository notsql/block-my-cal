const SCHEME = /^[a-z][a-z\d+.-]*:\/\//iu;

// A pasted link, which may lack its https://. Null when it isn't an address.
export const parseLink = (link: string): URL | null =>
  URL.parse(SCHEME.test(link) ? link : `https://${link}`);

export const isPlainHttps = (url: URL): boolean =>
  url.protocol === "https:" &&
  url.port === "" &&
  url.username === "" &&
  url.password === "";
