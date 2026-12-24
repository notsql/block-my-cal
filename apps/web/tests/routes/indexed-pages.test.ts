import { expect, it } from "vitest";

import { headMeta } from "../head-meta";

interface RouteModule {
  Route: {
    options: {
      head?: (input: never) => unknown;
    };
  };
}

// Every route file, so a new route is checked without being added here.
const routeFiles = import.meta.glob<RouteModule>([
  "../../src/routes/**/*.tsx",
  "!../../src/routes/**/-*/**",
]);

const LOAD_ALL_SCREENS_MS = 60_000;

const loadPages = () =>
  Promise.all(
    Object.entries(routeFiles).map(async ([file, load]) => {
      const { Route } = await load();
      const head = (await Route.options.head?.({} as never)) as
        | { meta?: unknown[] }
        | undefined;

      return {
        file: file.replace("../../src/routes/", ""),
        meta: headMeta(head?.meta),
      };
    })
  );

// Guest and invite addresses contain access tokens, so only the root may decide for them.
it(
  "keeps every page out of search except the home, privacy and terms pages",
  async () => {
    const pages = await loadPages();
    const robots = Object.fromEntries(
      pages
        .filter(({ meta }) => "name=robots" in meta)
        .map(({ file, meta }) => [file, meta["name=robots"]])
    );

    expect(Object.keys(routeFiles)).toEqual(
      expect.arrayContaining([
        "../../src/routes/login/index.tsx",
        "../../src/routes/welcome/index.tsx",
        "../../src/routes/book/$slug/index.tsx",
        "../../src/routes/g/$token/index.tsx",
        "../../src/routes/invite/$token/index.tsx",
        "../../src/routes/_auth/route.tsx",
        "../../src/routes/_auth/events/index.tsx",
      ])
    );
    expect(robots).toEqual({
      "__root.tsx": "noindex",
      "index.tsx": "index, follow",
      "privacy/index.tsx": "index, follow",
      "terms/index.tsx": "index, follow",
    });
  },
  LOAD_ALL_SCREENS_MS
);

it(
  "names the site to search engines on the home page only",
  async () => {
    const pages = await loadPages();
    const naming = pages
      .filter(({ meta }) => "script:ld+json" in meta)
      .map(({ file }) => file);

    expect(naming).toEqual(["index.tsx"]);
  },
  LOAD_ALL_SCREENS_MS
);
