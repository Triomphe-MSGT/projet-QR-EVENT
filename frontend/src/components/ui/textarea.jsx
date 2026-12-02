import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[120px] w-full resize-none rounded-2xl border border-input bg-card px-4 py-3 text-[15px] transition placeholder:text-muted-foreground focus-visible:border-coral focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/15 disabled:opacity-50 aria-[invalid=true]:border-destructive",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export { Textarea };
