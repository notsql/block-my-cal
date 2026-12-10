// TanStack Form keeps raw validator issues; FieldError wants { message } objects.
export const fieldMessages = (errors: unknown[]): { message?: string }[] =>
  errors.flatMap((error) =>
    error && typeof error === "object" && "message" in error
      ? [{ message: String(error.message) }]
      : []
  );
