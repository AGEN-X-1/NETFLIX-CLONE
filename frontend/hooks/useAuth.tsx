"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiFetch,
  getStoredProfileId,
  getStoredToken,
  setStoredProfileId,
  setStoredToken,
} from "@/lib/api";
import type { Profile, User } from "@/types";

interface AuthContextValue {
  user: User | null;
  profiles: Profile[];
  activeProfile: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, fullName: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfiles: () => Promise<Profile[]>;
  selectProfile: (profile: Profile) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfiles = useCallback(async (): Promise<Profile[]> => {
    try {
      const list = await apiFetch<Profile[]>("/profiles");
      setProfiles(list);
      const savedId = getStoredProfileId();
      const matched = list.find((p) => p.id === savedId) || list[0] || null;
      setActiveProfile(matched);
      if (matched) setStoredProfileId(matched.id);
      return list;
    } catch {
      setProfiles([]);
      setActiveProfile(null);
      return [];
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      const token = getStoredToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const me = await apiFetch<User>("/auth/me");
        if (!mounted) return;
        setUser(me);
        await loadProfiles();
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [loadProfiles]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await apiFetch<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.access_token);
    setUser(res.user);
    await loadProfiles();
    return res.user;
  };

  const register = async (
    email: string,
    password: string,
    fullName: string
  ): Promise<User> => {
    const res = await apiFetch<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    setStoredToken(res.access_token);
    setUser(res.user);
    await loadProfiles();
    return res.user;
  };

  const logout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" }, false);
    } catch {
      // ignore
    }
    setStoredToken(null);
    setStoredProfileId(null);
    setUser(null);
    setProfiles([]);
    setActiveProfile(null);
  };

  const selectProfile = (profile: Profile) => {
    setActiveProfile(profile);
    setStoredProfileId(profile.id);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profiles,
        activeProfile,
        loading,
        login,
        register,
        logout,
        refreshProfiles: loadProfiles,
        selectProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
