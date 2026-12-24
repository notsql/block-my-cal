import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

export const DEVICES_KEY = ["devices"];

export interface DeviceSession {
  expiresAt: Date;
  id: string;
  updatedAt: Date;
  userAgent?: string | null;
}

// Null when Better Auth wants a more recent sign-in before it lists them.
export const loadSessions = async (): Promise<DeviceSession[] | null> => {
  const { data, error } = await authAnswer(authClient.listSessions());

  if (error?.code === "SESSION_NOT_FRESH") {
    return null;
  }

  if (error !== null) {
    throw new Error(authErrorMessage(error));
  }

  return data;
};

// Live sessions: this device first, then the most recently active.
export const liveDevices = (
  sessions: DeviceSession[],
  sessionId: string,
  now: Date
): DeviceSession[] => {
  const live = sessions
    .filter(({ expiresAt }) => expiresAt > now)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return [
    ...live.filter(({ id }) => id === sessionId),
    ...live.filter(({ id }) => id !== sessionId),
  ];
};
