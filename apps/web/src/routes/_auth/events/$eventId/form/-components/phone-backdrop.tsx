// Greys the page behind the form on a phone, where its blocks have no box to set them apart.
// Dark mode's page is already darker than they are.
export const PhoneBackdrop = () => (
  <div
    aria-hidden="true"
    className="bg-muted pointer-events-none fixed inset-0 -z-10 md:hidden dark:hidden"
  />
);
