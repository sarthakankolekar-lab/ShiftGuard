import React, { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth, isFirebaseAuthConfigured } from "@/services/firebaseAuth";
import { api, isApiConfigured } from "@/services/api";
import type { UserProfile } from "@/types";

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code: unknown }).code)
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Invalid email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists in Firebase Authentication.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 8 characters.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait and try again.";
    case "auth/network-request-failed":
      return "Network error while contacting Firebase Authentication.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return err instanceof Error ? err.message : "Authentication error.";
  }
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isFirebaseAuthConfigured: boolean;
  isApiConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  acceptInvitationAndSignIn: (
    token: string,
    email: string,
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
    if (!isFirebaseAuthConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      if (!isApiConfigured) {
        setUser(null);
        setAuthError(
          "Firebase login succeeded, but Server 1 (VITE_API_BASE_URL) is not configured to verify your role."
        );
        setLoading(false);
        return;
      }

      try {
        const idToken = await fbUser.getIdToken();
        const profile = await api.me(idToken);
        if (profile.status === "active") {
          setUser(profile);
          setAuthError(null);
        } else {
          await firebaseSignOut(auth!);
          setUser(null);
          setAuthError("Your employee account is disabled or pending activation.");
        }
      } catch (err) {
        await firebaseSignOut(auth!);
        setUser(null);
        setAuthError(
          err instanceof Error
            ? err.message
            : "Unable to verify employee profile with Server 1."
        );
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
    if (!isFirebaseAuthConfigured || !auth) {
      throw new Error(
        "Firebase Authentication (VITE_FIREBASE_*) is not configured."
      );
    }
    if (!isApiConfigured) {
      throw new Error(
        "Server 1 API (VITE_API_BASE_URL) is not configured to verify employee roles."
      );
    }

    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const idToken = await cred.user.getIdToken();
      const profile = await api.me(idToken);
      if (profile.status !== "active") {
        await firebaseSignOut(auth);
        throw new Error("This account is disabled or awaiting activation.");
      }
      setUser(profile);
    } catch (err) {
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const acceptInvitationAndSignIn = async (
    token: string,
    email: string,
    name: string,
    password: string
  ) => {
    if (!isFirebaseAuthConfigured || !auth) {
      throw new Error("Firebase Authentication is not configured.");
    }
    if (!isApiConfigured) {
      throw new Error("Server 1 API (VITE_API_BASE_URL) is not configured.");
    }

    setAuthError(null);
    let createdUser = false;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      createdUser = true;
      const idToken = await cred.user.getIdToken();
      const profile = await api.acceptInvitation({ token, name }, idToken);
      setUser(profile);
    } catch (err) {
      if (createdUser && auth.currentUser) {
        // Avoid leaving an unlinked Firebase session if Server 1 rejects the invite
        await firebaseSignOut(auth);
      }
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const signOut = async () => {
    setAuthError(null);
    if (auth) {
      await firebaseSignOut(auth);
    }
    setUser(null);
  };

  const requestPasswordReset = async (email: string) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      throw new Error("Please enter your work email address.");
    }
    if (!isFirebaseAuthConfigured || !auth) {
      throw new Error("Firebase Authentication is not configured.");
    }
    try {
      await sendPasswordResetEmail(auth, trimmed);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isFirebaseAuthConfigured,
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
