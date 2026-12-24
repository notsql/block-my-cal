// Somebody who signed up with an emailed code has no name until they give one at /welcome.
export const hasName = (user: { name: string }): boolean =>
  user.name.trim() !== "";
