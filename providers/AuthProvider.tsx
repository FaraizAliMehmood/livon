import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { signupUser, loginUser, type ApiUser, type SignupInput, type LoginInput } from '../lib/api';
import { getAuthToken, setAuthToken, clearAuthToken, trpcClient } from '../lib/trpc';

const AUTH_USER_KEY = '@auth_user';

function mapApiUserToAuthUser(user: ApiUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatar,
    level: user.level,
    gender: user.gender,
    isVip: user.isVip,
    vipLevel: user.vipLevel ?? 0,
    coins: user.coins,
    diamonds: user.diamonds,
    followers: user.followers,
    following: user.following,
    friends: user.friends,
    visitors: user.visitors,
    bio: user.bio,
    isAdmin: false,
    frameUrl: user.frameUrl,
    entryEffectUrl: user.entryEffectUrl,
    equippedEntryId: user.equippedEntryId ?? undefined,
    themeUrl: user.themeUrl,
  };
}

export interface AuthUser {
  id: string;
  name: string;
  avatar: string;
  level: number;
  gender: 'male' | 'female';
  isVip: boolean;
  vipLevel: number;
  coins: number;
  diamonds: number;
  followers: number;
  following: number;
  friends: number;
  visitors: number;
  bio: string;
  isAdmin: boolean;
  specialId?: string;
  isAgency?: boolean;
  agencyName?: string;
  frameUrl?: string;
  entryEffectUrl?: string;
  equippedEntryId?: string;
  themeUrl?: string;
  equippedThemeId?: string;
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  const authLoadedRef = useRef<boolean>(false);

  const initQuery = useQuery({
    queryKey: ['auth-init'],
    queryFn: async () => {
      const storedToken = await getAuthToken();
      const storedUser = await AsyncStorage.getItem(AUTH_USER_KEY);

      if (storedToken && storedUser) {
        console.log('[Auth] Restored session from storage');
        return { token: storedToken, user: JSON.parse(storedUser) as AuthUser };
      }
      return { token: null, user: null };
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (authLoadedRef.current) return;

    if (initQuery.data) {
      authLoadedRef.current = true;
      setToken(initQuery.data.token);
      setUser(initQuery.data.user);
      setIsInitialized(true);
      return;
    }

    if (initQuery.isError) {
      authLoadedRef.current = true;
      console.log('[Auth] Failed to restore session:', initQuery.error);
      setIsInitialized(true);
    }
  }, [initQuery.data, initQuery.isError, initQuery.error]);

  const loginMutation = useMutation({
    mutationFn: async (input: LoginInput) => loginUser(input),
    onSuccess: async (data) => {
      const authUser = mapApiUserToAuthUser(data.user);

      await setAuthToken(data.token);
      await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(authUser));
      setToken(data.token);
      setUser(authUser);
      void queryClient.invalidateQueries({ queryKey: ['auth-init'] });
      console.log('[Auth] Login successful:', authUser.id);
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (input: { name: string; email: string; password: string; gender: 'male' | 'female' }) => {
      const result = await trpcClient.auth.register.mutate(input);
      return result;
    },
    onSuccess: async (data) => {
      const authUser: AuthUser = {
        id: data.user.id,
        name: data.user.name,
        avatar: data.user.avatar,
        level: data.user.level,
        gender: data.user.gender,
        isVip: data.user.isVip,
        vipLevel: data.user.vipLevel ?? 0,
        coins: data.user.coins,
        diamonds: data.user.diamonds,
        followers: data.user.followers,
        following: data.user.following,
        friends: data.user.friends,
        visitors: data.user.visitors,
        bio: data.user.bio,
        isAdmin: data.user.isAdmin,
      };

      await setAuthToken(data.token);
      await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(authUser));
      setToken(data.token);
      setUser(authUser);
      void queryClient.invalidateQueries({ queryKey: ['auth-init'] });
      console.log('[Auth] Registration successful:', authUser.id);
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (input: SignupInput) => signupUser(input),
    onSuccess: async (data) => {
      const authUser = mapApiUserToAuthUser(data.user);

      await setAuthToken(data.token);
      await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(authUser));
      setToken(data.token);
      setUser(authUser);
      void queryClient.invalidateQueries({ queryKey: ['auth-init'] });
      console.log('[Auth] Signup successful:', authUser.id);
    },
  });

  const logout = useCallback(async () => {
    await clearAuthToken();
    await AsyncStorage.removeItem(AUTH_USER_KEY);
    setToken(null);
    setUser(null);
    queryClient.clear();
    console.log('[Auth] Logged out');
  }, [queryClient]);

  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;

  const refreshUser = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const me = await trpcClient.auth.me.query();
      const authUser: AuthUser = {
        id: me.id,
        name: me.name,
        avatar: me.avatar,
        level: me.level,
        gender: me.gender,
        isVip: me.isVip,
        vipLevel: me.vipLevel ?? 0,
        coins: me.coins,
        diamonds: me.diamonds,
        followers: me.followers,
        following: me.following,
        friends: me.friends,
        visitors: me.visitors,
        bio: me.bio,
        isAdmin: me.isAdmin,
        specialId: me.specialId,
        isAgency: me.isAgency,
        agencyName: me.agencyName,
        frameUrl: me.frameUrl,
        entryEffectUrl: me.entryEffectUrl,
        equippedEntryId: me.equippedEntryId ?? undefined,
        themeUrl: me.themeUrl,
        equippedThemeId: me.equippedThemeId,
      };
      await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(authUser));
      setUser(authUser);
    } catch (err) {
      console.log('[Auth] Failed to refresh user:', err);
    }
  }, []);

  const updateLocalUser = useCallback(async (updates: Partial<AuthUser>) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated)).catch(err => {
        console.log('[Auth] Failed to save user updates:', err);
      });
      return updated;
    });
  }, []);

  const signInLocally = useCallback(async (authUser: AuthUser) => {
    const localToken = `local_${authUser.id}`;
    await setAuthToken(localToken);
    await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(authUser));
    setToken(localToken);
    setUser(authUser);
    console.log('[Auth] Local sign-in:', authUser.id);
  }, []);

  const login = loginMutation.mutate;
  const loginAsync = loginMutation.mutateAsync;
  const register = registerMutation.mutate;
  const signupAsync = signupMutation.mutateAsync;
  const isLoggingIn = loginMutation.isPending;
  const isRegistering = registerMutation.isPending;
  const isSigningUp = signupMutation.isPending;
  const loginError = loginMutation.error?.message ?? null;
  const registerError = registerMutation.error?.message ?? null;

  return useMemo(() => ({
    user,
    token,
    isAuthenticated: !!token && !!user,
    isAdmin: user?.isAdmin ?? false,
    isInitialized,
    isLoggingIn,
    isRegistering,
    isSigningUp,
    loginError,
    registerError,
    login,
    loginAsync,
    register,
    signupAsync,
    signInLocally,
    logout,
    refreshUser,
    updateLocalUser,
  }), [
    user, token, isInitialized,
    isLoggingIn, isRegistering, isSigningUp, loginError, registerError,
    login, loginAsync, register, signupAsync, signInLocally, logout, refreshUser, updateLocalUser,
  ]);
});
