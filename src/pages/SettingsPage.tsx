import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Server } from "lucide-react";
import { useData } from "@/context/DataContext";
import { API_BASE_URL } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export function SettingsPage() {
  const { settings, updateSettings, isApiConfigured } = useData();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Factory Details</CardTitle>
          <CardDescription>
            Basic info and shift timings for your factory
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-3 text-xs text-[#F87171]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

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

            <div className="border-t border-white/[0.09] pt-4">
              <h4 className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                Repeated Problem Alerts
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
                <span className="flex items-center gap-1.5 text-xs font-medium text-[#4ADE80]">
                  <CheckCircle2 className="h-4 w-4" />
                  Settings saved
                </span>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Configuration"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Backend & Auth Connection Status */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#A855F7]" />
            <div>
              <CardTitle>Authentication &amp; Backend Connection</CardTitle>
              <CardDescription>
                Firebase Authentication (identity only) + Render Server 1 (Neon PostgreSQL)
              </CardDescription>
            </div>
          </div>
          <Badge variant={isApiConfigured ? "success" : "warning"}>
            {isApiConfigured ? "Server 1 Configured" : "Pending Configuration"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-[#A1A1AA]">
          {isApiConfigured ? (
            <p>
              Server 1 endpoint:{" "}
              <code className="rounded bg-[#18181B] px-1.5 py-0.5 text-[#FAFAFA]">
                {API_BASE_URL}
              </code>
            </p>
          ) : (
            <p>
              Set{" "}
              <code className="rounded bg-[#18181B] px-1.5 py-0.5 text-[#FAFAFA]">
                VITE_API_BASE_URL
              </code>{" "}
              and <code className="rounded bg-[#18181B] px-1.5 py-0.5 text-[#FAFAFA]">VITE_FIREBASE_*</code> in <code className="rounded bg-[#18181B] px-1.5 py-0.5 text-[#FAFAFA]">.env.local</code>.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
