import * as React from "react";
import { cn } from "@/lib/utils";

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-xl border border-[#6592D6]/20 bg-[#101725] px-3 py-1.5 text-xs text-[#F4F7FC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3985FF]/45 focus-visible:border-[#3985FF]/60 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";
