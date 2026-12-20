import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {AppState} from 'react-native';
import {
  AuthSessionInfo,
  fetchAuthSession,
  fetchProfile,
  logoutSession,
  refreshAuthToken,
} from '../services/api';
import {decodeJwt, isStaffRole, primaryRole, rolesFromToken, tokenExpired} from '../services/pkce';
import {clearSession, storageGet, storageKeys, storageSet} from '../services/storage';
import {UserProfile} from '../types/profile';

interface AuthContextValue {
  ready: boolean;
  authenticated: boolean;
  token: string | null;
  keycloakId: string | null;
  roles: string[];
  role: string;
  isStaff: boolean;
  profile: UserProfile | null;
  sessionInfo: AuthSessionInfo | null;
  loadingProfile: boolean;
  profileError: string | null;
  signIn: (tokens: {accessToken: string; refreshToken: string; idToken?: string}) => Promise<void>;
  signOut: (options?: {allSessions?: boolean}) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSessionStatus: () => Promise<AuthSessionInfo | null>;
  refreshCurrentToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessionInfo, setSessionInfo] = useState<AuthSessionInfo | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const applyToken = useCallback(async (accessToken: string, refreshToken: string, idToken?: string) => {
    const nextRoles = rolesFromToken(accessToken);
    await storageSet(storageKeys.accessToken, accessToken);
    await storageSet(storageKeys.refreshToken, refreshToken);
    if (idToken) {
      await storageSet(storageKeys.idToken, idToken);
    }
    await storageSet(storageKeys.roles, primaryRole(nextRoles));
    await storageSet(storageKeys.loggedIn, 'true');
    setToken(accessToken);
    setRoles(nextRoles);
  }, []);

  const loadSessionStatus = useCallback(async (accessToken: string): Promise<AuthSessionInfo | null> => {
    const result = await fetchAuthSession(accessToken);
    if (result.ok && result.session) {
      setSessionInfo(result.session);
      if (Array.isArray(result.session.user?.roles) && result.session.user.roles.length > 0) {
        setRoles(current => Array.from(new Set([...current, ...(result.session?.user?.roles || [])])));
      }
      return result.session;
    }
    return null;
  }, []);

  const loadProfile = useCallback(
    async (accessToken: string) => {
      setLoadingProfile(true);
      setProfileError(null);
      try {
        const claims = decodeJwt(accessToken);
        const [profileRes, sessionRes] = await Promise.all([
          fetchProfile(accessToken, claims?.sub, claims?.email),
          loadSessionStatus(accessToken),
        ]);
        if (profileRes.ok) {
          const data = (profileRes.data?.data || profileRes.data) as UserProfile;
          setProfile(data);
          if (data?.role) {
            setRoles(current => Array.from(new Set([...current, String(data.role)])));
          }
        } else if (sessionRes?.customer) {
          setProfile(sessionRes.customer as UserProfile);
        } else if (sessionRes?.user) {
          setProfile({
            keycloakId: sessionRes.user.keycloakId,
            email: sessionRes.user.email,
            firstName: sessionRes.user.firstName,
            lastName: sessionRes.user.lastName,
            first_name: sessionRes.user.firstName,
            last_name: sessionRes.user.lastName,
            name: sessionRes.user.name,
            role: sessionRes.user.primaryRole,
            customer_id: sessionRes.user.customerId,
          });
        } else {
          throw new Error(profileRes.error || 'Failed to load profile');
        }
      } catch (error: any) {
        setProfileError(error?.message || 'Failed to load profile');
      } finally {
        setLoadingProfile(false);
      }
    },
    [loadSessionStatus],
  );

  const signIn = useCallback(
    async (tokens: {accessToken: string; refreshToken: string; idToken?: string}) => {
      await applyToken(tokens.accessToken, tokens.refreshToken, tokens.idToken);
      await loadProfile(tokens.accessToken);
    },
    [applyToken, loadProfile],
  );

  const signOut = useCallback(async (options?: {allSessions?: boolean}) => {
    // Revoke the session on the server first (best effort — never blocks logout).
    try {
      const [access, refresh] = await Promise.all([
        storageGet(storageKeys.accessToken),
        storageGet(storageKeys.refreshToken),
      ]);
      const claims = access ? decodeJwt(access) : null;
      const kcId = claims?.sub ? String(claims.sub) : undefined;
      if (access || refresh) {
        await logoutSession(access, refresh, {
          keycloakId: kcId,
          allSessions: options?.allSessions ?? false,
        });
      }
    } catch {
      // Offline or server error: still log out locally.
    }
    setToken(null);
    setRoles([]);
    setProfile(null);
    setSessionInfo(null);
    setProfileError(null);
    await clearSession();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (token) {
      await loadProfile(token);
    }
  }, [loadProfile, token]);

  const refreshSessionStatus = useCallback(async () => {
    if (!token) {
      return null;
    }
    return loadSessionStatus(token);
  }, [loadSessionStatus, token]);

  const refreshCurrentToken = useCallback(async () => {
    const refresh = await storageGet(storageKeys.refreshToken);
    if (!refresh) {
      return null;
    }
    const next = await refreshAuthToken(refresh);
    await applyToken(next.access_token, next.refresh_token || refresh, next.id_token);
    await loadSessionStatus(next.access_token);
    return next.access_token;
  }, [applyToken, loadSessionStatus]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let access = await storageGet(storageKeys.accessToken);
        const refresh = await storageGet(storageKeys.refreshToken);
        if (access && tokenExpired(access) && refresh) {
          const next = await refreshAuthToken(refresh);
          if (cancelled) {
            return;
          }
          await applyToken(next.access_token, next.refresh_token || refresh, next.id_token);
          access = next.access_token;
        } else if (access && !cancelled) {
          setToken(access);
          setRoles(rolesFromToken(access));
        }
        if (access && !cancelled) {
          await loadProfile(access);
        }
      } catch {
        await clearSession();
        if (!cancelled) {
          setToken(null);
          setRoles([]);
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyToken, loadProfile]);

  // Keep the access token fresh: refresh shortly before it expires, and again
  // whenever the app returns to the foreground (timers don't run in background).
  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    const refreshNow = async () => {
      const refresh = await storageGet(storageKeys.refreshToken);
      if (!refresh || cancelled) {
        return;
      }
      try {
        const next = await refreshAuthToken(refresh);
        if (!cancelled) {
          await applyToken(next.access_token, next.refresh_token || refresh, next.id_token);
        }
      } catch (error: any) {
        // Refresh token rejected → session is over. Network errors: keep the session and retry later.
        if (!cancelled && !/network/i.test(String(error?.message))) {
          await clearSession();
          setToken(null);
          setRoles([]);
          setProfile(null);
        }
      }
    };
    const exp = Number(decodeJwt(token)?.exp || 0) * 1000;
    const delay = exp ? Math.max(exp - Date.now() - 60_000, 5_000) : 0;
    const timer = delay ? setTimeout(refreshNow, delay) : undefined;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && tokenExpired(token, 60)) {
        refreshNow();
      }
    });
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
      sub.remove();
    };
  }, [token, applyToken]);

  const keycloakId = useMemo(() => {
    if (token) {
      const sub = decodeJwt(token)?.sub;
      if (sub) {
        return String(sub);
      }
    }
    return profile?.keycloakId ? String(profile.keycloakId) : sessionInfo?.user?.keycloakId || null;
  }, [token, profile, sessionInfo]);

  const role = primaryRole(
    roles.length ? roles : profile?.role ? [String(profile.role)] : [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      authenticated: Boolean(token),
      token,
      keycloakId,
      roles,
      role,
      isStaff: isStaffRole(role) || isStaffRole(String(profile?.role || '')),
      profile,
      sessionInfo,
      loadingProfile,
      profileError,
      signIn,
      signOut,
      refreshProfile,
      refreshSessionStatus,
      refreshCurrentToken,
    }),
    [
      ready,
      token,
      keycloakId,
      roles,
      role,
      profile,
      sessionInfo,
      loadingProfile,
      profileError,
      signIn,
      signOut,
      refreshProfile,
      refreshSessionStatus,
      refreshCurrentToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
