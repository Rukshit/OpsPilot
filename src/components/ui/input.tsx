import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-xl border border-[#6592D6]/20 bg-[#080B12]/80 px-3.5 py-2 text-sm text-[#F4F7FC] placeholder:text-[#66768D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3985FF]/45 focus-visible:border-[#3985FF]/60 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
