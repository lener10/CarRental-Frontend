import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as authService from "../services/authService.js";
import { TOKEN_KEY } from "../services/api.js";

const AuthContext = createContext(null);

function getTokenExpiration(token) {
  try {
    const encodedPayload = token.split(".")[1];
    if (!encodedPayload) return null;
    const base64Payload = encodedPayload
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(encodedPayload.length / 4) * 4, "=");
    const payload = JSON.parse(atob(base64Payload));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

const normalizeUser = (response) => {
  const root = response?.data || response || {};
  const nested = root?.user || {};
  const normalized = { ...root, ...nested };
  const firstName =
    nested.firstName ?? nested.first_name ?? root.firstName ?? root.first_name;
  const lastName =
    nested.lastName ?? nested.last_name ?? root.lastName ?? root.last_name;
  const mustChangePassword =
    nested.mustChangePassword ??
    nested.must_change_password ??
    root.mustChangePassword ??
    root.must_change_password;
  if (firstName !== undefined) normalized.firstName = firstName;
  if (lastName !== undefined) normalized.lastName = lastName;
  if (mustChangePassword !== undefined)
    normalized.mustChangePassword = mustChangePassword;
  return normalized;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_KEY),
  );
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    authService.logout();
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((profile) => {
    setUser((current) => ({ ...(current || {}), ...normalizeUser(profile) }));
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const profile = await authService.getProfile(token);
        setUser(normalizeUser(profile));
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, [token, logout]);

  useEffect(() => {
    if (!token) return undefined;
    const expiresAt = getTokenExpiration(token);
    if (!expiresAt) return undefined;

    let timeoutId;
    const scheduleLogout = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        logout();
        return;
      }
      timeoutId = window.setTimeout(
        scheduleLogout,
        Math.min(remaining, 2147483647),
      );
    };
    scheduleLogout();

    return () => window.clearTimeout(timeoutId);
  }, [token, logout]);

  const login = async (credentials) => {
    const payload = await authService.login(credentials);
    setToken(payload.access_token);
    setUser(normalizeUser(payload));
    return payload;
  };

  const hasRole = useCallback(
    (role) =>
      user?.role === role || (Array.isArray(role) && role.includes(user?.role)),
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      logout,
      hasRole,
      updateUser,
      isAuthenticated: Boolean(user),
    }),
    [user, token, loading, hasRole, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}

export default AuthContext;
