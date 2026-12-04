import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[104px] w-full rounded-xl border border-[#6592D6]/20 bg-[#080B12]/80 px-4 py-3 text-sm text-[#F4F7FC] placeholder:text-[#66768D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3985FF]/45 focus-visible:border-[#3985FF]/60 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
