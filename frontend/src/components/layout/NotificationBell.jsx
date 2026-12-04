import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Trash2, X } from "lucide-react";
import {
  useNotifications,
  useMarkAsRead,
  useMarkSingleAsRead,
  useDeleteNotification,
  useDeleteAllNotifications,
} from "../../hooks/useNotifications";
import { Button } from "@/components/ui/button";

const idOf = (n) => n.id || n._id;

/** « à l'instant », « il y a 5 min », « il y a 3 h », « 12 déc. » */
const timeAgo = (date) => {
  if (!date) return "";
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

/**
 * Cloche de notifications avec panneau déroulant.
 * Toucher une notification la marque comme lue et ouvre la page concernée.
 * Chaque notification peut être supprimée ; « Tout effacer » vide la liste.
 */
const NotificationBell = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: notifications } = useNotifications({ enabled: true });
  const markAll = useMarkAsRead();
  const markOne = useMarkSingleAsRead();
  const removeOne = useDeleteNotification();
  const removeAll = useDeleteAllNotifications();
  const unread = useMemo(() => notifications?.filter((n) => !n.isRead).length || 0, [notifications]);

  const openNotification = (n) => {
    if (!n.isRead) markOne.mutate(idOf(n));
    if (n.link) {
      setOpen(false);
      navigate(n.link);
    }
  };

  const clearAll = () => {
    if (window.confirm("Supprimer toutes vos notifications ?")) removeAll.mutate();
  };

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label={unread ? `Notifications, ${unread} non lue${unread > 1 ? "s" : ""}` : "Notifications"} onClick={() => setOpen((o) => !o)} className="relative">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lift animate-fade-up sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between px-4 py-3">
              <p className="font-semibold">Notifications</p>
              <div className="flex items-center gap-1">
                {notifications?.length > 0 && (
                  <Button variant="ghost" size="sm" type="button" className="h-8 text-xs text-ink-500" onClick={clearAll} disabled={removeAll.isPending}>
                    <Trash2 className="h-3.5 w-3.5" /> Tout effacer
                  </Button>
                )}
                <Button variant="ghost" size="icon" type="button" aria-label="Fermer" className="h-8 w-8" onClick={() => setOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <ul className="max-h-96 overflow-y-auto border-t border-ink-100">
              {notifications?.length ? (
                notifications.map((n) => (
                  <li key={idOf(n)} className="group flex items-start hover:bg-ink-50">
                    <button type="button" onClick={() => openNotification(n)} className="flex min-w-0 flex-1 gap-3 px-4 py-3 text-left text-sm">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-coral"}`} />
                      <span className="min-w-0">
                        <span className={`block ${n.isRead ? "text-ink-500" : "text-ink-900"}`}>{n.message}</span>
                        <span className="mt-0.5 block text-xs text-ink-400">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Supprimer cette notification"
                      onClick={() => removeOne.mutate(idOf(n))}
                      className="m-2 rounded-lg p-2 text-ink-400 hover:bg-white hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-4 py-10 text-center text-sm text-ink-500">Aucune notification pour le moment.</li>
              )}
            </ul>
            {unread > 0 && (
              <button type="button" onClick={() => markAll.mutate()} className="w-full border-t border-ink-100 px-4 py-3 text-sm font-semibold text-coral hover:bg-ink-50">
                Tout marquer comme lu
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
