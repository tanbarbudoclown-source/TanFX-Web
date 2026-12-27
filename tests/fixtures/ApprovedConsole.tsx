// Test-only fixture: represent a previously approved non-admin member.
// Never included in the production Vite configuration or build.
import { createContext, type ReactNode } from 'react';

export const AuthUiContext = createContext({
  isAdmin: false,
  isOfflineAuthorized: false,
  offlineGrantExpiresAt: null as number | null,
  onOpenAdminPanel: () => undefined,
});

export function AccessGate({ children }: { children: ReactNode }) {
  return children;
}
