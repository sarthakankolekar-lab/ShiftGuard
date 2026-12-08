import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Lock, Mail, ServerOff, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginPage() {
  const { signIn, isFirebaseAuthConfigured, isApiConfigured, authError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleError = error ?? authError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#09090B] px-4 py-10 text-[#FAFAFA]">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A855F7] text-white shadow-xs">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#FAFAFA]">
            ShiftGuard
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Factory Downtime &amp; Predictive Maintenance
          </p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Sign in</CardTitle>
            <CardDescription>
              Only invited factory staff can sign in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {(!isFirebaseAuthConfigured || !isApiConfigured) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-[#FDE68A]">
                <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                <div className="space-y-1">
                  {!isFirebaseAuthConfigured && (
                    <p>
                      Firebase Authentication (<code className="rounded bg-black/30 px-1 py-0.5">VITE_FIREBASE_*</code>) is not configured.
                    </p>
                  )}
                  {!isApiConfigured && (
                    <p>
                      Render Server 1 (<code className="rounded bg-black/30 px-1 py-0.5">VITE_API_BASE_URL</code>) is not configured to verify employee roles.
                    </p>
                  )}
                </div>
              </div>
            )}

            {visibleError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-3 text-xs text-[#F87171]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{visibleError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Work Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#71717A]" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@company.com"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#A855F7] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#71717A]" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    className="pl-9"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="border-t border-white/[0.09] pt-4 text-center text-xs text-[#A1A1AA]">
              Have an invitation code from your Main Employee?{" "}
              <Link
                to="/accept-invite"
                className="font-medium text-[#A855F7] hover:underline"
              >
                Accept invitation
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
