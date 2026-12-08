import { formatRelativeTime } from "@/lib/utils";
import type { ActivityEvent } from "@/types";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Settings,
  Sparkles,
  UserPlus,
} from "lucide-react";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  breakdown: AlertTriangle,
  maintenance: ClipboardList,
  handover: CheckCircle2,
  handover_submitted: CheckCircle2,
  handover_updated: CheckCircle2,
  machine: Cpu,
  team: UserPlus,
  member_status_updated: UserPlus,
  invitation_created: UserPlus,
  invitation_revoked: UserPlus,
  inspection: Activity,
  settings_updated: Settings,
  predictive: Sparkles,
};

const TONE_DOTS: Record<string, string> = {
  critical: "bg-[#EF4444] ring-[#EF4444]/20",
  warning: "bg-[#F59E0B] ring-[#F59E0B]/20",
  success: "bg-[#22C55E] ring-[#22C55E]/20",
  info: "bg-[#A855F7] ring-[#A855F7]/20",
};

export function ActivityTimeline({ events }: { events: ActivityEvent[] }) {
  if (events.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#71717A]">
        No recent factory activity recorded.
      </p>
    );
  }

  return (
    <div className="relative space-y-5 pl-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-white/[0.09]">
      {events.map((event) => {
        const Icon = ICONS[event.type] ?? Activity;
        const dotClass = TONE_DOTS[event.severity ?? "info"] ?? TONE_DOTS.info;
        return (
          <div key={event.id} className="relative">
            <span
              className={`absolute -left-6 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full ring-4 ${dotClass}`}
            >
              <Icon className="h-2.5 w-2.5 text-white" />
            </span>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-[#FAFAFA]">
                  {event.title}
                </p>
                <span className="shrink-0 text-xs text-[#71717A] tabular-nums">
                  {formatRelativeTime(event.timestamp)}
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA]">{event.description}</p>
              <p className="text-[11px] text-[#71717A]">By {event.actorName}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
