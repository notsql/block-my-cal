import type { AuthProvider } from "./auth";
import type { ConnectorKind } from "./connector";

export interface NamedEvent {
  id: string;
  name: string;
}

export interface ConnectedEvent extends NamedEvent {
  connections: ConnectorKind[];
}

// A linked Google or Microsoft account, as its owner sees it: never its tokens.
export interface LoginView {
  // False while it is the only way in for somebody whose email is not verified.
  canUnlink: boolean;
  // The address of that login, which may differ from the sign-in address.
  email: string | null;
  events: ConnectedEvent[];
  id: string;
  provider: AuthProvider;
}

export interface LoginsView {
  logins: LoginView[];
  recentSignIn: boolean;
}

export interface DeletionView {
  // The person is taken off these.
  leaves: NamedEvent[];
  recentSignIn: boolean;
  // These stop the deletion until they have another organiser or are deleted.
  soleOrganiserOf: NamedEvent[];
}
