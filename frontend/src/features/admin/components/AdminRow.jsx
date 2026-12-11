import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/** Ligne de liste d'administration : vignette, textes, boutons Modifier / Supprimer toujours visibles. */
const AdminRow = ({ leading, title, subtitle, meta, onEdit, onDelete, deleting }) => (
  <li className="flex items-center gap-3 py-3">
    {leading}
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">{title}</p>
      {subtitle && <p className="truncate text-xs text-ink-500">{subtitle}</p>}
    </div>
    {meta && <div className="hidden shrink-0 sm:block">{meta}</div>}
    {onEdit && (
      <Button variant="ghost" size="icon" type="button" aria-label={t("Modifier {0}", title)} onClick={onEdit} className="h-9 w-9">
        <Pencil className="h-4 w-4" />
      </Button>
    )}
    {onDelete && (
      <Button variant="ghost" size="icon" type="button" aria-label={t("Supprimer {0}", title)} onClick={onDelete} disabled={deleting} className="h-9 w-9 hover:bg-red-50 hover:text-red-600">
        <Trash2 className="h-4 w-4" />
      </Button>
    )}
  </li>
);

export const AdminHeader = ({ title, count, action }) => (
  <div className="mb-2 flex items-center justify-between gap-4">
    <div>
      <h2 className="section-title">{title}</h2>
      <p className="text-sm text-ink-500">{count}</p>
    </div>
    {action}
  </div>
);

export default AdminRow;
