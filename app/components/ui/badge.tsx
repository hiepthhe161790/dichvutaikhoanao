import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-lg border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-400",
        secondary:
          "border-[#E2E8F0] bg-[#F1F5F9] text-[#475569] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
        success:
          "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-400",
        warning:
          "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-400",
        destructive:
          "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-400",
        info:
          "border-[#BAE6FD] bg-[#F0F9FF] text-[#0284C7] dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-400",
        outline:
          "border-[#E2E8F0] bg-white text-[#475569] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
