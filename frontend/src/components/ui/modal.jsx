import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./dialog";
import { cn } from "@/lib/utils";

const WIDTHS = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl" };

/**
 * Fenêtre modale prête à l'emploi, construite sur le Dialog shadcn/ui (Radix) :
 * piège du focus, Échap, retour du focus et rôle « dialog » sont gérés par Radix.
 */
const Modal = ({ open, onClose, title, description, children, footer, size = "md", className }) => (
  <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
    <DialogContent className={cn(WIDTHS[size], className)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
      </DialogHeader>
      <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
      {footer && <DialogFooter>{footer}</DialogFooter>}
    </DialogContent>
  </Dialog>
);

export default Modal;
