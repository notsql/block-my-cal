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
      <TanStackRouterDevtools position="bottom-left" />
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
    ],
    links: [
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
