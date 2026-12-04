import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#3985FF]/35 bg-[#3985FF]/14 text-[#65B7FF]",
        success: "border-[#21C78A]/35 bg-[#21C78A]/14 text-[#21C78A]",
        warning: "border-[#F2B84B]/35 bg-[#F2B84B]/14 text-[#F2B84B]",
        destructive: "border-[#F16F75]/35 bg-[#F16F75]/14 text-[#F16F75]",
        secondary: "border-[#6592D6]/20 bg-[#151F30] text-[#9AA9BD]",
        info: "border-[#65B7FF]/35 bg-[#65B7FF]/12 text-[#65B7FF]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
