import type { LucideIcon } from "lucide-react";
import { CountUp } from "@/components/ui/count-up";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: "default" | "warning" | "critical" | "success";
  variant?: "light" | "charcoal";
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  sublabel,
  icon: Icon,
  tone = "default",
  variant = "charcoal",
  onClick,
}: KpiCardProps) {
  const isSecondary = variant === "charcoal";

  const toneStyles = {
    default: "bg-[#EFF6FF] text-[#2563EB]",
    warning: "bg-[#FFFBEB] text-[#D97706]",
    critical: "bg-[#FEF2F2] text-[#DC2626]",
    success: "bg-[#F0FDF4] text-[#16A34A]",
  };

  return (
    <SpotlightCard
      theme="light"
      spotlightColor="#2563EB"
      intensity={0.14}
      spotlightSize={220}
      softness={0.75}
      shape="circle"
      borderGlow={0.45}
      proximity={80}
      smoothing={0.3}
      grain={0}
      ambient={false}
      flare={false}
      style={
        isSecondary
          ? ({ "--spotlight-card-surface": "#FFFFFF" } as React.CSSProperties)
          : undefined
      }
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "p-5 transition-all duration-200",
        onClick &&
          "cursor-pointer select-none hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(37,99,235,0.18)] active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1F3F6] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
            {label}
          </p>
          <div className="text-2xl font-bold tracking-tight text-[#0F172A]">
            <CountUp
              to={value}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
              duration={0.6}
            />
          </div>
          {sublabel && (
            <p className="text-xs text-[#64748B]">{sublabel}</p>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            toneStyles[tone]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </SpotlightCard>
  );
}
