export const AuthMode = {
  SignIn: "signin",
  SignUp: "signup",
} as const;
export type AuthMode = (typeof AuthMode)[keyof typeof AuthMode];
