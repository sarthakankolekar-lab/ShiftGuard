import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import {
  auth,
  db,
  isDemoAllowed,
  isFirebaseConfigured,
} from "@/services/firebase";
import { DEMO_USERS } from "@/data/demoData";
import type { UserProfile, UserRole } from "@/types";

const DEMO_SESSION_KEY = "shiftguard_demo_user_uid";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isDemoMode: boolean;
  isFirebaseConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInAsDemoRole: (role: UserRole) => void;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  completeDemoInviteRegistration: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      if (isDemoAllowed) {
        const savedUid = localStorage.getItem(DEMO_SESSION_KEY);
        if (savedUid) {
          const storedUsersRaw = localStorage.getItem("shiftguard_demo_users");
          const users: UserProfile[] = storedUsersRaw
            ? JSON.parse(storedUsersRaw)
            : DEMO_USERS;
          const found = users.find(
            (u) => u.uid === savedUid && u.status === "active"
          );
          if (found) setUser(found);
        }
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const snap = await getDoc(doc(db!, "users", fbUser.uid));
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          if (data.status === "active") {
            setUser({ ...data, uid: fbUser.uid });
          } else {
            await firebaseSignOut(auth!);
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      throw new Error("Please enter both email and password.");
    }

    if (isFirebaseConfigured && auth) {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      return;
    }

    if (!isDemoAllowed) {
      throw new Error(
        "Firebase is not configured for this production deployment."
      );
    }

    // Local Demo Mode authentication
    const storedUsersRaw = localStorage.getItem("shiftguard_demo_users");
    const users: UserProfile[] = storedUsersRaw
      ? JSON.parse(storedUsersRaw)
      : DEMO_USERS;

    const matched = users.find(
      (u) => u.email.toLowerCase() === trimmedEmail
    );
    if (!matched) {
      throw new Error(
        "No account found for this email. ShiftGuard uses invitation-only access."
      );
    }
    if (matched.status !== "active") {
      throw new Error(
        "This account is disabled or pending invitation acceptance."
      );
    }
    if (password.length < 6) {
      throw new Error(
        "Invalid credentials. Password must be at least 6 characters."
      );
    }
    localStorage.setItem(DEMO_SESSION_KEY, matched.uid);
    setUser(matched);
  };

  const signInAsDemoRole = (role: UserRole) => {
    if (isFirebaseConfigured || !isDemoAllowed) return;
    const storedUsersRaw = localStorage.getItem("shiftguard_demo_users");
    const users: UserProfile[] = storedUsersRaw
      ? JSON.parse(storedUsersRaw)
      : DEMO_USERS;
    const matched = users.find(
      (u) => u.role === role && u.status === "active"
    );
    if (matched) {
      localStorage.setItem(DEMO_SESSION_KEY, matched.uid);
      setUser(matched);
    }
  };

  const completeDemoInviteRegistration = (profile: UserProfile) => {
    if (isFirebaseConfigured || !isDemoAllowed) return;
    localStorage.setItem(DEMO_SESSION_KEY, profile.uid);
    setUser(profile);
  };

  const signOut = async () => {
    if (isFirebaseConfigured && auth) {
      await firebaseSignOut(auth);
    } else {
      localStorage.removeItem(DEMO_SESSION_KEY);
    }
    setUser(null);
  };

  const requestPasswordReset = async (email: string) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      throw new Error("Please enter your work email address.");
    }
    if (isFirebaseConfigured && auth) {
      await sendPasswordResetEmail(auth, trimmed);
      return;
    }
    if (!isDemoAllowed) {
      throw new Error("Firebase Authentication is not configured.");
    }
    const storedUsersRaw = localStorage.getItem("shiftguard_demo_users");
    const users: UserProfile[] = storedUsersRaw
      ? JSON.parse(storedUsersRaw)
      : DEMO_USERS;
    const exists = users.some((u) => u.email.toLowerCase() === trimmed);
    if (!exists) {
      throw new Error("No active factory account matches that email address.");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode: isDemoAllowed,
        isFirebaseConfigured,
        signIn,
        signInAsDemoRole,
        signOut,
        requestPasswordReset,
        completeDemoInviteRegistration,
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
