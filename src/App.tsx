import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { DataProvider } from "@/context/DataContext";
import { AppShell } from "@/components/layout/AppShell";
import { CustomCursor } from "@/components/ui/custom-cursor";
import { LoginPage } from "@/pages/auth/LoginPage";
import { AcceptInvitePage } from "@/pages/auth/AcceptInvitePage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { MachinesPage } from "@/pages/MachinesPage";
import { BreakdownsPage } from "@/pages/BreakdownsPage";
import { MaintenancePage } from "@/pages/MaintenancePage";
import { DailyInspectionsPage } from "@/pages/DailyInspectionsPage";
import { PredictiveIntelligencePage } from "@/pages/PredictiveIntelligencePage";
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
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-sm text-[#A1A1AA]">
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
      <CustomCursor />
      <AuthProvider>
        <DataProvider>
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
                  <RequireAuth
                    allowedRoles={["main_employee", "supervisor", "technician"]}
                  >
                    <MaintenancePage />
                  </RequireAuth>
                }
              />
              <Route path="inspections" element={<DailyInspectionsPage />} />
              <Route
                path="predictive"
                element={
                  <RequireAuth
                    allowedRoles={["main_employee", "supervisor", "technician"]}
                  >
                    <PredictiveIntelligencePage />
                  </RequireAuth>
                }
              />
              <Route path="handover" element={<ShiftHandoverPage />} />
              <Route
                path="analytics"
                element={
                  <RequireAuth allowedRoles={["main_employee", "supervisor"]}>
                    <AnalyticsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="team"
                element={
                  <RequireAuth allowedRoles={["main_employee", "supervisor"]}>
                    <TeamPage />
                  </RequireAuth>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireAuth allowedRoles={["main_employee", "supervisor"]}>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
