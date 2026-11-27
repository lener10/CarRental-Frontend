import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as authService from "../services/authService.js";

const AuthContext = createContext(null);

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
    localStorage.getItem("carrental_access_token"),
  );
  const [loading, setLoading] = useState(true);

  const logout = () => {
    authService.logout();
    setToken(null);
    setUser(null);
  };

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
  }, [token]);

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
