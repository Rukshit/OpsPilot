import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3985FF]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#080B12] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#3985FF] text-white hover:bg-[#4c91ff] shadow-[0_6px_20px_-6px_rgba(57,133,255,0.55)] border border-[#65B7FF]/30",
        destructive:
          "bg-[#F16F75]/15 text-[#F16F75] hover:bg-[#F16F75]/25 border border-[#F16F75]/35",
        outline:
          "border border-[#6592D6]/25 bg-[#101725]/80 text-[#F4F7FC] hover:bg-[#151F30] hover:border-[#65B7FF]/40",
        secondary:
          "bg-[#151F30] text-[#F4F7FC] hover:bg-[#1b273c] border border-[#6592D6]/20",
        ghost:
          "text-[#9AA9BD] hover:bg-[#151F30]/80 hover:text-[#F4F7FC]",
        success:
          "bg-[#21C78A] text-[#05140e] font-semibold hover:bg-[#2cd697] shadow-[0_6px_20px_-6px_rgba(33,199,138,0.45)]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { buttonVariants };
