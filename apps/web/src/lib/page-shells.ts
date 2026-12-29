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
  event: {
    availability: "/shells/event-availability",
    form: "/shells/event-form",
    response: "/shells/event-response",
    responses: "/shells/event-responses",
    settings: "/shells/event-settings",
  },
  events: "/shells/events",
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
  { path: "/events", outputPath: SHELL_PATHS.events },
  { path: "/events/_/form", outputPath: SHELL_PATHS.event.form },
  { path: "/events/_/responses", outputPath: SHELL_PATHS.event.responses },
  { path: "/events/_/responses/_", outputPath: SHELL_PATHS.event.response },
  {
    path: "/events/_/availability",
    outputPath: SHELL_PATHS.event.availability,
  },
  { path: "/events/_/settings", outputPath: SHELL_PATHS.event.settings },
  { path: "/account", outputPath: SHELL_PATHS.app },
  { path: "/not-found", outputPath: SHELL_PATHS.notFound },
];

// The first match wins.
const SHELL_ROUTES: readonly { outputPath: string; pattern: RegExp }[] = [
  { pattern: /^\/login\/?$/u, outputPath: SHELL_PATHS.login },
  { pattern: /^\/welcome\/?$/u, outputPath: SHELL_PATHS.welcome },
  { pattern: /^\/book\/[^/]+\/?$/u, outputPath: SHELL_PATHS.book },
  { pattern: /^\/g\/[^/]+(?:\/answers)?\/?$/u, outputPath: SHELL_PATHS.guest },
  { pattern: /^\/invite\/[^/]+\/?$/u, outputPath: SHELL_PATHS.invite },
  { pattern: /^\/events\/?$/u, outputPath: SHELL_PATHS.events },
  { pattern: /^\/events\/new(?:\/.*)?$/u, outputPath: SHELL_PATHS.app },
  {
    pattern: /^\/events\/[^/]+(?:\/form)?\/?$/u,
    outputPath: SHELL_PATHS.event.form,
  },
  {
    pattern: /^\/events\/[^/]+\/responses\/?$/u,
    outputPath: SHELL_PATHS.event.responses,
  },
  {
    pattern: /^\/events\/[^/]+\/responses\/[^/]+\/?$/u,
    outputPath: SHELL_PATHS.event.response,
  },
  {
    pattern: /^\/events\/[^/]+\/availability\/?$/u,
    outputPath: SHELL_PATHS.event.availability,
  },
  {
    pattern: /^\/events\/[^/]+\/settings(?:\/.*)?$/u,
    outputPath: SHELL_PATHS.event.settings,
  },
  { pattern: /^\/events\/.*$/u, outputPath: SHELL_PATHS.app },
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
