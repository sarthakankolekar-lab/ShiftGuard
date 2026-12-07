import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { DataProvider } from "@/context/DataContext";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/pages/auth/LoginPage";
import { AcceptInvitePage } from "@/pages/auth/AcceptInvitePage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { MachinesPage } from "@/pages/MachinesPage";
import { BreakdownsPage } from "@/pages/BreakdownsPage";
import { MaintenancePage } from "@/pages/MaintenancePage";
import { ShiftHandoverPage } from "@/pages/ShiftHandoverPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { TeamPage } from "@/pages/TeamPage";
import { SettingsPage } from "@/pages/SettingsPage";
import type { UserRole } from "@/types";

function RequireAuth({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F1F3F6] text-sm text-[#64748B]">
        Loading ShiftGuard workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <DataProvider>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/accept-invite"
              element={
                <PublicOnlyRoute>
                  <AcceptInvitePage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPasswordPage />
                </PublicOnlyRoute>
              }
            />

            <Route
              path="/"
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="machines" element={<MachinesPage />} />
              <Route path="breakdowns" element={<BreakdownsPage />} />
              <Route
                path="maintenance"
                element={
                  <RequireAuth allowedRoles={["supervisor", "technician"]}>
                    <MaintenancePage />
                  </RequireAuth>
                }
              />
              <Route path="handover" element={<ShiftHandoverPage />} />
              <Route
                path="analytics"
                element={
                  <RequireAuth allowedRoles={["supervisor"]}>
                    <AnalyticsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="team"
                element={
                  <RequireAuth allowedRoles={["supervisor"]}>
                    <TeamPage />
                  </RequireAuth>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireAuth allowedRoles={["supervisor"]}>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </DataProvider>
    </BrowserRouter>
  );
}

export default App;
