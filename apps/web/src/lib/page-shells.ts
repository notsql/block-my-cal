export const PRERENDER_HEADER = "x-prerender";

interface PrerenderedPage {
  outputPath: string;
  path: string;
}

interface PageShell {
  outputPath: string;
  status: 200 | 404;
}

const SHELL_PATHS = {
  app: "/shells/app",
  book: "/shells/book",
  guest: "/shells/g",
  invite: "/shells/invite",
  login: "/shells/login",
  notFound: "/shells/not-found",
  welcome: "/shells/welcome",
} as const;

// Built once per deploy. Cloudflare serves the first three itself; the Worker serves the shells.
export const PRERENDERED_PAGES: readonly PrerenderedPage[] = [
  { path: "/", outputPath: "/" },
  { path: "/privacy", outputPath: "/privacy" },
  { path: "/terms", outputPath: "/terms" },
  { path: "/login", outputPath: SHELL_PATHS.login },
  { path: "/welcome", outputPath: SHELL_PATHS.welcome },
  { path: "/book/_", outputPath: SHELL_PATHS.book },
  { path: "/g/_", outputPath: SHELL_PATHS.guest },
  { path: "/invite/_", outputPath: SHELL_PATHS.invite },
  { path: "/events", outputPath: SHELL_PATHS.app },
  { path: "/not-found", outputPath: SHELL_PATHS.notFound },
];

const SHELL_ROUTES: readonly { outputPath: string; pattern: RegExp }[] = [
  { pattern: /^\/login\/?$/u, outputPath: SHELL_PATHS.login },
  { pattern: /^\/welcome\/?$/u, outputPath: SHELL_PATHS.welcome },
  { pattern: /^\/book\/[^/]+\/?$/u, outputPath: SHELL_PATHS.book },
  { pattern: /^\/g\/[^/]+(?:\/answers)?\/?$/u, outputPath: SHELL_PATHS.guest },
  { pattern: /^\/invite\/[^/]+\/?$/u, outputPath: SHELL_PATHS.invite },
  { pattern: /^\/events(?:\/.*)?$/u, outputPath: SHELL_PATHS.app },
  { pattern: /^\/account\/?$/u, outputPath: SHELL_PATHS.app },
  { pattern: /^\/settings\/?$/u, outputPath: SHELL_PATHS.app },
  { pattern: /^\/connect\/onedrive\/?$/u, outputPath: SHELL_PATHS.app },
];

export const pageShellFor = (pathname: string): PageShell => {
  const route = SHELL_ROUTES.find(({ pattern }) => pattern.test(pathname));

  if (!route) {
    return { outputPath: SHELL_PATHS.notFound, status: 404 };
  }

  return { outputPath: route.outputPath, status: 200 };
};
