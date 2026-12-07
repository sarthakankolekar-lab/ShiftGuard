import { AlertTriangle, RefreshCw, ServerOff } from "lucide-react";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";

export function BackendStatusBanner() {
  const { isApiConfigured, loadError, loading, refreshAll } = useData();

  if (!isApiConfigured) {
    return (
      <div
        role="status"
        className="flex flex-col justify-between gap-3 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4 text-xs text-[#FDE68A] sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-2.5">
          <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <div>
            <p className="font-semibold text-[#FBBF24]">
              Backend API Not Connected (Pending Integration)
            </p>
            <p className="mt-0.5 text-[#FDE68A]/90">
              Set <code className="rounded bg-black/30 px-1 py-0.5">VITE_API_BASE_URL</code> in <code className="rounded bg-black/30 px-1 py-0.5">.env.local</code> to connect to Server 1 (Inspection Analysis API). No simulated data is shown.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex flex-col justify-between gap-3 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5] sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <div>
            <p className="font-semibold text-[#F87171]">
              Unable to Load Live Data from Backend
            </p>
            <p className="mt-0.5">{loadError}</p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => void refreshAll()}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Retry
        </Button>
      </div>
    );
  }

  return null;
}
