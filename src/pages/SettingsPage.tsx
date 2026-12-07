import React, { useState } from "react";
import { CheckCircle2, Database, RotateCcw } from "lucide-react";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export function SettingsPage() {
  const { settings, updateSettings, isDemoMode, resetDemoData } = useData();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Factory Workspace Profile</CardTitle>
          <CardDescription>
            Single-factory workspace configuration and shift schedules
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-name">Factory Name</Label>
                <Input
                  id="s-name"
                  value={form.factoryName}
                  onChange={(e) =>
                    setForm({ ...form, factoryName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-code">Plant Code</Label>
                <Input
                  id="s-code"
                  value={form.factoryCode}
                  onChange={(e) =>
                    setForm({ ...form, factoryCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-loc">Location</Label>
                <Input
                  id="s-loc"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-tz">Timezone</Label>
                <Input
                  id="s-tz"
                  value={form.timezone}
                  onChange={(e) =>
                    setForm({ ...form, timezone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-4">
              <h4 className="mb-3 text-sm font-semibold text-[#1E293B]">
                Repeated Fault & Downtime Thresholds
              </h4>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="s-thresh">Repeat Fault Count</Label>
                  <Input
                    id="s-thresh"
                    type="number"
                    min={2}
                    max={20}
                    value={form.repeatFaultThreshold}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        repeatFaultThreshold: Number(e.target.value) || 3,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-win">Window (Days)</Label>
                  <Input
                    id="s-win"
                    type="number"
                    min={7}
                    max={90}
                    value={form.repeatFaultWindowDays}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        repeatFaultWindowDays: Number(e.target.value) || 30,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-crit">Critical Downtime (Mins)</Label>
                  <Input
                    id="s-crit"
                    type="number"
                    min={15}
                    value={form.autoFlagCriticalDowntimeMins}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        autoFlagCriticalDowntimeMins:
                          Number(e.target.value) || 60,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {saved ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4" />
                  Settings saved
                </span>
              ) : (
                <span />
              )}
              <Button type="submit">Save Configuration</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Firebase Backend Readiness Card */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#2563EB]" />
            <div>
              <CardTitle>Backend & Firebase Connection</CardTitle>
              <CardDescription>
                Firestore, Firebase Auth, Storage, and Security Rules status
              </CardDescription>
            </div>
          </div>
          <Badge variant={isDemoMode ? "warning" : "success"}>
            {isDemoMode ? "Local Demo Mode" : "Connected to Firebase"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[#475569]">
          {isDemoMode ? (
            <>
              <p>
                Firebase environment variables (<code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">VITE_FIREBASE_*</code>) are not configured yet. Changes are persisted locally in your browser so you can test all workflows.
              </p>
              <p className="text-xs text-[#64748B]">
                To connect a live Firebase project, copy <code className="rounded bg-[#F1F5F9] px-1 py-0.5">.env.example</code> to <code className="rounded bg-[#F1F5F9] px-1 py-0.5">.env.local</code>, add your web app keys, and deploy <code className="rounded bg-[#F1F5F9] px-1 py-0.5">firestore.rules</code> and <code className="rounded bg-[#F1F5F9] px-1 py-0.5">storage.rules</code>.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  resetDemoData();
                  setSaved(true);
                  setTimeout(() => setSaved(false), 2000);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Dataset
              </Button>
            </>
          ) : (
            <p className="text-xs text-[#15803D]">
              Live Firebase Authentication and Cloud Firestore listeners are active.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
