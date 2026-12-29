import { Toaster } from "@bmc/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import { AuthFrame } from "@/components/auth-frame";
import { NotFound } from "@/components/not-found";
import { ENV } from "@/env";
import type { orpc } from "@/utils/orpc";

import appCss from "../index.css?url";
export interface RouterAppContext {
  orpc: typeof orpc;
  queryClient: QueryClient;
}

// No layout matched, so the public frame stands in for one.
const RootNotFound = () => (
  <AuthFrame>
    <NotFound />
  </AuthFrame>
);

const RootDocument = () => (
  <html lang="en-GB">
    <head>
      <HeadContent />
    </head>
    <body>
      <Outlet />
      <Toaster richColors />
      <TanStackRouterDevtools position="bottom-right" />
      <ReactQueryDevtools buttonPosition="bottom-right" position="bottom" />
      <Scripts />
    </body>
  </html>
);

export const Route = createRootRouteWithContext<RouterAppContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "notcal",
      },
      {
        name: "description",
        content:
          "Schedule recruitment interviews with panels drawn from your teams. Hosts join free; guests book from one link.",
      },
      {
        name: "theme-color",
        content: "#ffffff",
      },
      // Guest and invite addresses contain access tokens, so a page is private unless it says otherwise.
      {
        name: "robots",
        content: "noindex",
      },
      // No og:title, og:url or canonical link here: every page would inherit them.
      {
        property: "og:site_name",
        content: "notcal",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:locale",
        content: "en_GB",
      },
      {
        property: "og:image",
        content: new URL("/og.png", ENV.VITE_WEB_URL).href,
      },
      {
        property: "og:image:width",
        content: "1200",
      },
      {
        property: "og:image:height",
        content: "630",
      },
      {
        property: "og:image:alt",
        content: "notcal: interview panels, without the spreadsheet",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
    links: [
      // Connects while the scripts load. With credentials, as calls to the API are, or the
      // browser would open a second connection for them.
      {
        rel: "preconnect",
        href: new URL(ENV.VITE_SERVER_URL).origin,
        crossOrigin: "use-credentials",
      },
      {
        rel: "icon",
        href: "/favicon.svg",
        type: "image/svg+xml",
      },
      {
        rel: "preload",
        href: "/fonts/archivo-latin.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),

  component: RootDocument,
  notFoundComponent: RootNotFound,
});
