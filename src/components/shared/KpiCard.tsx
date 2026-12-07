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
    default: "bg-[#A855F7]/15 text-[#A855F7]",
    warning: "bg-[#F59E0B]/15 text-[#F59E0B]",
    critical: "bg-[#EF4444]/15 text-[#EF4444]",
    success: "bg-[#22C55E]/15 text-[#22C55E]",
  };

  return (
    <SpotlightCard
      theme="dark"
      spotlightColor="#ffffff"
      intensity={0.15}
      spotlightSize={240}
      softness={0.7}
      shape="circle"
      borderGlow={0.6}
      proximity={80}
      smoothing={0.3}
      grain={0}
      ambient={false}
      flare
      style={
        isSecondary
          ? ({ "--spotlight-card-surface": "#18181B" } as React.CSSProperties)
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
          "cursor-pointer select-none hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
            {label}
          </p>
          <div className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            <CountUp
              to={value}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
              duration={0.6}
            />
          </div>
          {sublabel && (
            <p className="text-xs text-[#71717A]">{sublabel}</p>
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
