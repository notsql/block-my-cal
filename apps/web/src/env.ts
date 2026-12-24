declare global {
  interface ImportMetaEnv {
    readonly VITE_GOOGLE_API_KEY?: string;
    readonly VITE_GOOGLE_APP_ID?: string;
    readonly VITE_SERVER_URL?: string;
    readonly VITE_WEB_URL?: string;
  }
}

const required = (
  name: keyof ImportMetaEnv,
  value: string | undefined
): string => {
  if (!value) {
    throw new Error(
      `${name} is not set. Run Vite through the package scripts, which load it from Infisical.`
    );
  }

  return value;
};

export const ENV = {
  // Google Picker's browser key and the Cloud project number: both public by design.
  VITE_GOOGLE_API_KEY: required(
    "VITE_GOOGLE_API_KEY",
    import.meta.env.VITE_GOOGLE_API_KEY
  ),
  VITE_GOOGLE_APP_ID: required(
    "VITE_GOOGLE_APP_ID",
    import.meta.env.VITE_GOOGLE_APP_ID
  ),
  VITE_SERVER_URL: required("VITE_SERVER_URL", import.meta.env.VITE_SERVER_URL),
  // This site's own address, for the links search engines and link previews need in full.
  VITE_WEB_URL: required("VITE_WEB_URL", import.meta.env.VITE_WEB_URL),
} as const;
