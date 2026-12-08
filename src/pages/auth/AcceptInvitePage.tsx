import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, isApiConfigured } from "@/services/api";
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
  const { acceptInvitationAndSignIn } = useAuth();

  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [verifiedInvite, setVerifiedInvite] = useState<VerifiedInvitePreview | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!isApiConfigured) return;
    const trimmed = token.trim().toUpperCase();
    if (trimmed.length < 6) {
      setVerifiedInvite(null);
      setVerifyError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setVerifying(true);
      setVerifyError(null);
      try {
        const res = await api.verifyInvitation(trimmed);
        setVerifiedInvite(res);
      } catch (err) {
        setVerifiedInvite(null);
        setVerifyError(
          err instanceof Error ? err.message : "Invalid or expired invitation."
        );
      } finally {
        setVerifying(false);
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!verifiedInvite) {
      setError("Please enter a valid invitation code verified by the server.");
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
      await acceptInvitationAndSignIn(
        token.trim().toUpperCase(),
        verifiedInvite.email,
        fullName.trim() || verifiedInvite.name,
        password
      );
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
    <div className="flex min-h-screen flex-col justify-center bg-[#F1F3F6] px-4 py-10 text-[#1E293B]">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1E293B]">
            Join Your Factory Team
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Your role is already set by your supervisor.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Check Your Invite Code</CardTitle>
            <CardDescription>
              Enter the code from your supervisor to create your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isApiConfigured && (
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                Backend API (<code className="rounded bg-[#F1F5F9] px-1 py-0.5">VITE_API_BASE_URL</code>) is not configured.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="invite-token">Invitation Code</Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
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

            {verifyError && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#DC2626]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{verifyError}</span>
              </div>
            )}

            {verifiedInvite && (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" />
                    Valid Invitation
                  </span>
                  <RoleBadge role={verifiedInvite.role} />
                </div>
                <div className="text-xs text-[#334155] space-y-0.5">
                  <p>
                    <span className="text-[#64748B]">Email:</span>{" "}
                    {verifiedInvite.email}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Department:</span>{" "}
                    {verifiedInvite.department}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Shift:</span>{" "}
                    {verifiedInvite.shift}
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#DC2626]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="full-name">Full Name</Label>
                <Input
                  id="full-name"
                  placeholder={verifiedInvite?.name ?? "Your full name"}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!verifiedInvite}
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
                  disabled={!verifiedInvite}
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
                  disabled={!verifiedInvite}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !verifiedInvite}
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
