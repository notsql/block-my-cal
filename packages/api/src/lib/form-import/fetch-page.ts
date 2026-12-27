const MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

interface Rules {
  // Throws when the address must not be fetched.
  checkRedirect: (target: URL) => void;
  signal: AbortSignal;
}

// Redirects are followed by hand, so nothing is fetched without being checked first.
export const fetchPage = async (
  url: URL,
  rules: Rules,
  redirectsLeft = MAX_REDIRECTS
): Promise<Response> => {
  const response = await fetch(url.href, {
    redirect: "manual",
    signal: rules.signal,
  });

  if (!REDIRECT_STATUSES.has(response.status)) {
    return response;
  }

  const location = response.headers.get("Location");
  const target = location === null ? null : URL.parse(location, url);

  if (target === null) {
    throw new Error("The redirect leads nowhere");
  }

  rules.checkRedirect(target);

  if (redirectsLeft === 0) {
    throw new Error("Too many redirects");
  }

  return await fetchPage(target, rules, redirectsLeft - 1);
};
