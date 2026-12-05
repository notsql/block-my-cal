declare global {
  interface ImportMetaEnv {
    readonly VITE_SERVER_URL?: string;
  }
}

const serverUrl = import.meta.env.VITE_SERVER_URL;
if (!serverUrl) {
  throw new Error(
    "VITE_SERVER_URL is not set. Run Vite through the package scripts, which load it from Infisical."
  );
}

export const ENV = {
  VITE_SERVER_URL: serverUrl,
} as const;
