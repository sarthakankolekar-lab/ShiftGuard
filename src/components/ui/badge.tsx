import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#A855F7]/30 bg-[#A855F7]/15 text-[#D8B4FE]",
        secondary: "border-white/[0.1] bg-[#18181B] text-[#A1A1AA]",
        success: "border-[#22C55E]/30 bg-[#22C55E]/15 text-[#4ADE80]",
        warning: "border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#FBBF24]",
        critical: "border-[#EF4444]/30 bg-[#EF4444]/15 text-[#F87171]",
        outline: "border-white/[0.14] bg-[#18181B] text-[#E4E4E7]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
