import { describe, expect, it } from "vitest";

import {
  PRERENDER_HEADER,
  PRERENDERED_PAGES,
  pageShellFor,
} from "@/lib/page-shells";
import routeTreeSource from "@/routeTree.gen.ts?raw";

const TRAILING_SLASH = /\/$/u;

// Read from the generated file's text: importing the tree would load every screen.
const getRoutePaths = (): string[] => {
  const [, afterStart = ""] = routeTreeSource.split("fullPaths:");
  const [union = ""] = afterStart.split("fileRoutesByTo:");

  return [...union.matchAll(/'(?<path>[^']*)'/gu)].map(
    (match) => match.groups?.path ?? ""
  );
};

const withoutTrailingSlash = (path: string): string =>
  path === "/" ? path : path.replace(TRAILING_SLASH, "");

const outputPaths = PRERENDERED_PAGES.map((page) => page.outputPath);

const pagesUnderTheirOwnPath = PRERENDERED_PAGES.filter(
  (page) => page.path === page.outputPath
).map((page) => page.path);

const routesNeedingShell = getRoutePaths()
  .filter(
    (path) => !pagesUnderTheirOwnPath.includes(withoutTrailingSlash(path))
  )
  .map((path) => path.replaceAll(/\$\w*/gu, "abc123"));

describe("PRERENDER_HEADER", () => {
  it("is the header the build sends", () => {
    expect(PRERENDER_HEADER).toBe("x-prerender");
  });
});

describe("PRERENDERED_PAGES", () => {
  it("lists the public pages under their own path, and one shell per group of routes", () => {
    const pages = Object.fromEntries(
      PRERENDERED_PAGES.map((page) => [page.path, page.outputPath])
    );

    expect(PRERENDERED_PAGES).toHaveLength(10);
    expect(pages).toEqual({
      "/": "/",
      "/privacy": "/privacy",
      "/terms": "/terms",
      "/login": "/shells/login",
      "/welcome": "/shells/welcome",
      "/book/_": "/shells/book",
      "/g/_": "/shells/g",
      "/invite/_": "/shells/invite",
      "/events": "/shells/app",
      "/not-found": "/shells/not-found",
    });
  });
});

describe("pageShellFor", () => {
  it.each([
    ["/login", "/shells/login"],
    ["/welcome", "/shells/welcome"],
    ["/book/design-chat", "/shells/book"],
    ["/g/token123", "/shells/g"],
    ["/g/token123/answers", "/shells/g"],
    ["/invite/token123", "/shells/invite"],
    ["/events", "/shells/app"],
    ["/events/new", "/shells/app"],
    ["/events/abc123/settings/connectors/calendar", "/shells/app"],
    ["/connect/onedrive", "/shells/app"],
    ["/account", "/shells/app"],
    ["/settings", "/shells/app"],
  ])(
    "starts %s from %s, with or without a trailing slash",
    (path, outputPath) => {
      expect(pageShellFor(path)).toEqual({ outputPath, status: 200 });
      expect(pageShellFor(`${path}/`)).toEqual({ outputPath, status: 200 });
    }
  );

  it.each([
    "/nope",
    "/login/extra",
    "/welcome/extra",
    "/book",
    "/book/",
    "/book/a/b",
    "/g",
    "/g/a/b",
    "/invite",
    "/invite/a/b",
    "/eventsx",
    "/connect",
    "/connect/onedrive/extra",
    "/settings/extra",
    "/assets/old.js",
  ])("answers %s with the not-found shell and a 404", (path) => {
    expect(pageShellFor(path)).toEqual({
      outputPath: "/shells/not-found",
      status: 404,
    });
  });

  // A new route without a shell would be a 404 in production only.
  it("finds the routes in the generated route tree", () => {
    expect(routesNeedingShell).toContain("/login/");
    expect(routesNeedingShell).toContain("/account/");
    expect(routesNeedingShell).toContain("/settings/");
    expect(routesNeedingShell).toContain("/book/abc123/");
    expect(routesNeedingShell).toContain(
      "/events/abc123/settings/rooms/abc123/"
    );
    expect(routesNeedingShell).not.toContain("/privacy/");
  });

  // Importing questions is a dialog on the Form tab, not pages of its own.
  it("finds no page for importing questions", () => {
    expect(routesNeedingShell).toContain("/events/abc123/form/");
    expect(
      routesNeedingShell.filter((path) => path.includes("/form/import"))
    ).toEqual([]);
  });

  it.each(routesNeedingShell)(
    "has a prebuilt shell for the route %s",
    (path) => {
      const shell = pageShellFor(path);

      expect(shell.status).toBe(200);
      expect(outputPaths).toContain(shell.outputPath);
    }
  );

  it("has a prebuilt not-found shell", () => {
    expect(outputPaths).toContain(pageShellFor("/nope").outputPath);
  });
});
