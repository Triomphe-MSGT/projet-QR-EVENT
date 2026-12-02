import { useMemo, useState } from "react";
import { Bell, X } from "lucide-react";
import { useNotifications, useMarkAsRead, useMarkSingleAsRead } from "../../hooks/useNotifications";
import { Button } from "@/components/ui/button";

/** Cloche de notifications avec panneau déroulant. */
const NotificationBell = () => {
  const [open, setOpen] = useState(false);
  const { data: notifications } = useNotifications({ enabled: true });
  const markAll = useMarkAsRead();
  const markOne = useMarkSingleAsRead();
  const unread = useMemo(() => notifications?.filter((n) => !n.isRead).length || 0, [notifications]);

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label="Notifications" onClick={() => setOpen((o) => !o)} className="relative">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lift animate-fade-up sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between px-4 py-3">
              <p className="font-semibold">Notifications</p>
              <Button variant="ghost" size="icon" type="button" aria-label="Fermer" className="h-8 w-8" onClick={() => setOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-96 overflow-y-auto border-t border-ink-100">
              {notifications?.length ? (
                notifications.map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => markOne.mutate(n._id)}
                    className="flex w-full gap-3 px-4 py-3 text-left text-sm hover:bg-ink-50"
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-coral"}`} />
                    <span className={n.isRead ? "text-ink-500" : "text-ink-900"}>{n.message}</span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-10 text-center text-sm text-ink-500">Aucune notification pour le moment.</p>
              )}
            </div>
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
