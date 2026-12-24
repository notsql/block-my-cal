// Where somebody goes once they are signed in and have a name.
export const nextPage = (redirect?: string) => ({
  href: redirect ?? "/events",
});
