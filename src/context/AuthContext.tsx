import React, { createContext, useContext, useEffect, useState } from "react";
import {
  api,
  getStoredAuthToken,
  isApiConfigured,
  setStoredAuthToken,
} from "@/services/api";
import type { UserProfile } from "@/types";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isApiConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  acceptInvitationAndSignIn: (
    token: string,
    name: string,
    password: string
  ) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isApiConfigured) {
      setLoading(false);
      return;
    }

    const token = getStoredAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    api
      .me()
      .then((profile) => {
        if (!active) return;
        if (profile.status === "active") {
          setUser(profile);
          setAuthError(null);
        } else {
          setStoredAuthToken(null);
          setUser(null);
          setAuthError("Your account is disabled or pending activation.");
        }
      })
      .catch(() => {
        if (!active) return;
        setStoredAuthToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      throw new Error("Please enter both email and password.");
    }
    setAuthError(null);
    const res = await api.login(trimmedEmail, password);
    if (res.user.status !== "active") {
      throw new Error("This account is disabled or awaiting activation.");
    }
    setStoredAuthToken(res.accessToken);
    setUser(res.user);
  };

  const acceptInvitationAndSignIn = async (
    token: string,
    name: string,
    password: string
  ) => {
    setAuthError(null);
    const res = await api.acceptInvitation({ token, name, password });
    setStoredAuthToken(res.accessToken);
    setUser(res.user);
  };

  const signOut = async () => {
    setAuthError(null);
    try {
      if (isApiConfigured) {
        await api.logout();
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      setStoredAuthToken(null);
      setUser(null);
    }
  };

  const requestPasswordReset = async (email: string) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      throw new Error("Please enter your work email address.");
    }
    await api.requestPasswordReset(trimmed);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isApiConfigured,
        signIn,
        acceptInvitationAndSignIn,
        signOut,
        requestPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
