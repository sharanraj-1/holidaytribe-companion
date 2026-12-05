import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        gold: "bg-gold text-ink shadow-sm hover:bg-gold-400",
        // Lime: the primary brand action (one per screen where possible)
        accent: "bg-accent text-accent-foreground shadow-sm hover:bg-lime-bright",
        // Teal: a confident secondary action on calm, informational or ops surfaces (swap, resolve, approve)
        teal: "bg-teal text-ink shadow-sm hover:bg-teal-bright",
        outline: "border border-border bg-card text-primary hover:bg-secondary",
        soft: "bg-secondary text-primary hover:bg-gold-100",
        ghost: "text-primary hover:bg-secondary",
        destructive: "bg-destructive text-white hover:bg-red-700",
        sos: "bg-sev-1 text-white shadow-lift hover:bg-red-700",
        link: "text-teal-ink underline-offset-4 hover:underline px-0 h-auto",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-10 px-4 text-sm",
        xs: "h-8 rounded-lg px-3 text-xs",
        lg: "h-14 px-6 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading && <Loader2 className="animate-spin" aria-hidden />}
            {children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
