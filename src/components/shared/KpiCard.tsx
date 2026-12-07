import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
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
  onClick,
}: KpiCardProps) {
  const toneStyles = {
    default: "bg-[#EFF6FF] text-[#2563EB]",
    warning: "bg-[#FFFBEB] text-[#D97706]",
    critical: "bg-[#FEF2F2] text-[#DC2626]",
    success: "bg-[#F0FDF4] text-[#16A34A]",
  };

  return (
    <Card
      onClick={onClick}
      className={cn(
        "transition-colors",
        onClick && "cursor-pointer hover:border-[#CBD5E1]"
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              {label}
            </p>
            <div className="text-2xl font-bold tracking-tight text-[#1E293B]">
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
      </CardContent>
    </Card>
  );
}
