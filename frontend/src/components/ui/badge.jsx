import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold [&_svg]:size-3.5", {
  variants: {
    variant: {
      default: "bg-inverse text-inverse-foreground",
      secondary: "bg-secondary text-secondary-foreground",
      accent: "bg-accent text-coral",
      outline: "border border-border text-foreground",
      glass: "border border-white/20 bg-night/35 text-white backdrop-blur-md",
      success: "bg-emerald-50 text-emerald-700",
      destructive: "bg-red-50 text-red-700",
    },
  },
  defaultVariants: { variant: "default" },
});

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
