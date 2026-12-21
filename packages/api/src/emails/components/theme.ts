// The web app's tokens (packages/ui globals.css) as hex: email clients do not read oklch.
export const colour = {
  ink: "#13161c",
  inkOn: "#fcfcfc",
  cobalt: "#005ccc",
  muted: "#5a5e65",
  border: "#dfe1e5",
  gridLine: "#e9ebef",
  mist: "#f2f3f6",
  paper: "#ffffff",
} as const;

// Archivo shows where the client has it; the rest fall back to the platform sans.
export const fontStack =
  "Archivo, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
