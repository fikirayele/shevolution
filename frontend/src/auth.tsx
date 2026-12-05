import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, tokenStore, type Account } from "./api";

type AuthContextValue = {
  user: Account | null;
  loading: boolean;
  login: (email: string, password: string, otp?: string) => Promise<Account>;
  register: (body: Record<string, unknown>) => ReturnType<typeof api.auth.register>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const clear = () => { if (active) setUser(null); };
    window.addEventListener("safecircle:unauthorized", clear);
    if (tokenStore.get()) {
      api.auth.me().then(({ user: current }) => { if (active) setUser(current); })
        .catch(() => { tokenStore.clear(); if (active) setUser(null); })
        .finally(() => { if (active) setLoading(false); });
    } else setLoading(false);
    return () => { active = false; window.removeEventListener("safecircle:unauthorized", clear); };
  }, []);

  const login = useCallback(async (email: string, password: string, otp?: string) => {
    const result = await api.auth.login({ email, password, ...(otp ? { otp } : {}) });
    tokenStore.set(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback((body: Record<string, unknown>) => api.auth.register(body), []);

  const logout = useCallback(async () => {
    const token = tokenStore.get();
    tokenStore.clear();
    setUser(null);
    if (!token) return;
    try {
      await api.auth.logout(token);
    } catch {
      // Local sign-out must still complete if the token expired or the API is unavailable.
    }
  }, []);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
