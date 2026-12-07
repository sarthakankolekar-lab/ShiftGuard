import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-white/[0.12] bg-[#18181B] px-3 py-1.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] focus-visible:border-[#A855F7] disabled:cursor-not-allowed disabled:bg-[#111111] disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
