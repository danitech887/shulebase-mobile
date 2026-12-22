import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  apiRequest,
  loginWithCredentials,
  normalizeUser,
  type RawUserPayload,
} from "../services/api";
import { authStorage, type AuthUser, type UserRole } from "../services/auth-storage";

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: (
    identifier: string,
    password: string,
    expectedRole?: UserRole | null
  ) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [token, savedUser] = await Promise.all([
          authStorage.getAccessToken(),
          authStorage.getUser(),
        ]);

        if (!active) return;

        if (token && savedUser) {
          setUser(savedUser);
          // Silently sync latest user payload from Django in background
          apiRequest<RawUserPayload>("/api/students/auth/me/")
            .then(async (me) => {
              if (!active || !me) return;
              const normalized = normalizeUser(me, savedUser.username);
              await authStorage.setUser(normalized);
              if (active) setUser(normalized);
            })
            .catch(() => {
              // Keep cached user if temporarily offline
            });
        } else if (!token && savedUser) {
          await authStorage.clear();
          if (active) setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(
    async (
      identifier: string,
      password: string,
      expectedRole?: UserRole | null
    ) => {
      const loggedIn = await loginWithCredentials(
        identifier,
        password,
        expectedRole
      );
      setUser(loggedIn);
      return loggedIn;
    },
    []
  );

  const signOut = useCallback(async () => {
    const refresh = await authStorage.getRefreshToken();
    try {
      await apiRequest("/api/students/auth/logout/", {
        method: "POST",
        auth: false,
        body: JSON.stringify(refresh ? { refresh } : {}),
      });
    } catch {
      // Ignore network/token errors so local logout always completes
    }
    await authStorage.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = await authStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return;
    }

    const me = await apiRequest<RawUserPayload>("/api/students/auth/me/");
    const normalized = normalizeUser(me);
    await authStorage.setUser(normalized);
    setUser(normalized);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, signIn, signOut, refreshUser }),
    [user, isLoading, signIn, signOut, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
