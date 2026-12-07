import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { httpsCallable } from "firebase/functions";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { functions, isFirebaseConfigured } from "@/services/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RoleBadge } from "@/components/shared/StatusBadge";
import type { ShiftName, UserRole } from "@/types";

interface VerifiedInvitePreview {
  email: string;
  name: string;
  role: UserRole;
  department: string;
  shift: ShiftName;
}

export function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { invitations, acceptInvitation } = useData();
  const { completeDemoInviteRegistration, signIn, isDemoMode } = useAuth();

  const [token, setToken] = useState(
    searchParams.get("token") ?? (isDemoMode ? "SG-INV-7842-K9" : "")
  );
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Server-verified invite state when Firebase is configured
  const [remoteInvite, setRemoteInvite] = useState<VerifiedInvitePreview | null>(null);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) return;
    const trimmed = token.trim().toUpperCase();
    if (trimmed.length < 6) {
      setRemoteInvite(null);
      setRemoteError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setVerifying(true);
      setRemoteError(null);
      try {
        const verifyFn = httpsCallable<{ token: string }, VerifiedInvitePreview>(
          functions!,
          "verifyInvitation"
        );
        const res = await verifyFn({ token: trimmed });
        setRemoteInvite(res.data);
      } catch (err) {
        setRemoteInvite(null);
        setRemoteError(
          err instanceof Error ? err.message : "Invalid or expired invitation."
        );
      } finally {
        setVerifying(false);
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [token]);

  const demoMatchedInvite = useMemo(() => {
    if (isFirebaseConfigured) return null;
    return (
      invitations.find(
        (i) => i.token.toUpperCase() === token.trim().toUpperCase()
      ) ?? null
    );
  }, [invitations, token]);

  const demoInvalidReason = useMemo(() => {
    if (isFirebaseConfigured) return null;
    if (!token.trim()) return null;
    if (!demoMatchedInvite) return "No invitation found for this code.";
    if (demoMatchedInvite.status === "accepted")
      return "This invitation has already been accepted.";
    if (demoMatchedInvite.status === "revoked")
      return "This invitation was revoked by a supervisor.";
    if (new Date(demoMatchedInvite.expiresAt).getTime() < Date.now())
      return "This invitation has expired.";
    return null;
  }, [demoMatchedInvite, token]);

  const activeInvite: VerifiedInvitePreview | null = isFirebaseConfigured
    ? remoteInvite
    : demoInvalidReason
      ? null
      : demoMatchedInvite;

  const invalidReason = isFirebaseConfigured ? remoteError : demoInvalidReason;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activeInvite) {
      setError("Please enter a valid invitation code first.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const profile = await acceptInvitation(
        token,
        fullName || activeInvite.name,
        password
      );
      if (isFirebaseConfigured) {
        await signIn(profile.email, password);
      } else {
        completeDemoInviteRegistration(profile);
      }
      navigate("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to accept invitation."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F1F3F6] px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1E293B]">
            Accept Workspace Invitation
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Your role is pre-assigned by your plant supervisor.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Invitation Verification</CardTitle>
            <CardDescription>
              Enter your invitation code to activate your ShiftGuard account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invite-token">Invitation Code</Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
                <Input
                  id="invite-token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="SG-INV-XXXX-XX"
                  className="pl-9 font-mono uppercase"
                />
              </div>
              {verifying && (
                <p className="text-xs text-[#64748B]">Verifying invitation...</p>
              )}
            </div>

            {invalidReason && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{invalidReason}</span>
              </div>
            )}

            {activeInvite && (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" />
                    Valid Invitation
                  </span>
                  <RoleBadge role={activeInvite.role} />
                </div>
                <div className="text-xs text-[#334155] space-y-0.5">
                  <p>
                    <span className="text-[#64748B]">Email:</span>{" "}
                    {activeInvite.email}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Department:</span>{" "}
                    {activeInvite.department}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Shift:</span>{" "}
                    {activeInvite.shift}
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="full-name">Full Name</Label>
                <Input
                  id="full-name"
                  placeholder={activeInvite?.name ?? "Your full name"}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!activeInvite}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">Create Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={!activeInvite}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={!activeInvite}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !activeInvite}
              >
                {submitting ? "Activating Account..." : "Activate Account"}
              </Button>
            </form>

            <div className="pt-2 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#1E293B]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
