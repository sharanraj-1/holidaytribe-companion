import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      gold: "bg-gold-100 text-gold-700",
      muted: "bg-muted text-muted-foreground",
      success: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      warning: "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300",
      danger: "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300",
      info: "bg-teal-wash text-teal-ink",
      // Solid teal for a live or active status (use sparingly, one or two per screen)
      live: "bg-teal text-ink",
      outline: "border border-border text-primary",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
