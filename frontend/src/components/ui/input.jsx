import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      "flex h-12 w-full rounded-2xl border border-input bg-card px-4 text-[15px] transition placeholder:text-muted-foreground focus-visible:border-coral focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/15 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export { Input };
