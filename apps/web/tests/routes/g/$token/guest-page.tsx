import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import type { AnyRoute } from "@tanstack/react-router";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";

import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { createQueryClient } from "@/utils/query-client";

import {
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../components/booking/public-event-fixture";
import { TEN_TO_ELEVEN } from "../../../components/booking/time-ranges";

export const TOKEN = "tok_abc";
export const TEN = new Date("2027-01-09T02:00:00Z");
export const HALF_TEN = new Date("2027-01-09T02:30:00Z");

export const SENT_MEETING = {
  endsAt: HALF_TEN,
  format: "in_person",
  meetUrl: null,
  onOrganiserCalendar: false,
  roomName: "Seminar Room 1",
  startsAt: TEN,
} as const;

// Somebody who has booked Software from 10:00 to 11:00, and waits for their meeting.
export const guestBookingFixture = (
  overrides: Partial<GuestBooking> = {}
): GuestBooking => ({
  answers: [],
  email: "grace@example.com",
  event: publicEventFixture(),
  eventName: "Robotics Society Recruitment",
  meeting: null,
  name: "Grace Hopper",
  publicSlug: SLUG,
  slotStarts: [],
  status: "submitted",
  teamIds: [SOFTWARE],
  times: [TEN_TO_ELEVEN],
  ...overrides,
});

interface RouteFile {
  Route: { update: (options: never) => unknown };
}

// Loaded with this file, so that no test spends its own time on it.
const routeFiles = import.meta.glob<RouteFile>(
  "../../../../src/routes/g/**/index.tsx",
  { eager: true }
);

const ROUTES_FOLDER = "../../../../src/routes";
const FILE_NAME = /index\.tsx$/u;

// Opens the guest's page, or one under it such as "/answers", with every page they can move
// between: `g/$token/index.tsx` and `g/$token/answers/index.tsx`.
export const openGuestPage = async (
  under = "",
  queryClient: QueryClient = createQueryClient()
) => {
  const rootRoute = createRootRoute();
  const pages = Object.entries(routeFiles).map(([file, { Route }]) => {
    const path = file.replace(ROUTES_FOLDER, "").replace(FILE_NAME, "");

    return Route.update({
      getParentRoute: () => rootRoute,
      id: path,
      path,
    } as never) as AnyRoute;
  });
  const router = createRouter({
    context: {} as never,
    history: createMemoryHistory({
      initialEntries: [`/g/${TOKEN}${under}`],
    }),
    routeTree: (rootRoute as AnyRoute).addChildren(pages as never) as never,
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>
  );
  await router.load();

  return { queryClient, router };
};

export const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
