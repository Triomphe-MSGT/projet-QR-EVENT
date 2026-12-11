import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, CalendarDays, CheckCheck, LayoutDashboard, Ticket, Trash2, X } from "lucide-react";
import {
  useNotifications,
  useMarkAsRead,
  useMarkSingleAsRead,
  useDeleteNotification,
  useDeleteAllNotifications,
} from "../../hooks/useNotifications";
import { Button } from "@/components/ui/button";
import { t, LOCALE } from "@/i18n";

const idOf = (n) => n.id || n._id;
const DAY_MS = 24 * 60 * 60 * 1000;

/** « à l'instant », « 5 min », « 3 h », « 2 j », puis la date */
const timeAgo = (date) => {
  if (!date) return "";
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return t("à l'instant");
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} j`;
  return new Date(date).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
};

/** Pastille d'icône selon la page ouverte par la notification. */
const iconFor = (link = "") => {
  if (link.startsWith("/my-qrcodes")) return Ticket;
  if (link.startsWith("/dashboard") || link.startsWith("/organizer")) return LayoutDashboard;
  if (link.startsWith("/events")) return CalendarDays;
  return Bell;
};

const NotificationItem = ({ notification: n, onOpen, onDelete }) => {
  const Icon = iconFor(n.link);
  return (
    <li className={`group relative flex items-center rounded-xl ${n.isRead ? "" : "bg-coral/[0.07]"}`}>
      <button type="button" onClick={() => onOpen(n)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-ink-100/60">
        <span className="relative shrink-0">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-100 text-ink-700">
            <Icon className="h-5 w-5" />
          </span>
          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-sunset ring-2 ring-surface">
            <Bell className="h-2.5 w-2.5 text-white" strokeWidth={3} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={`line-clamp-3 text-[14px] leading-snug ${n.isRead ? "text-ink-600" : "font-medium text-ink-950"}`}>{n.message}</span>
          <span className={`mt-0.5 block text-xs ${n.isRead ? "text-ink-400" : "font-semibold text-coral"}`}>{timeAgo(n.createdAt)}</span>
        </span>
        {!n.isRead && <span className="h-3 w-3 shrink-0 rounded-full bg-coral" aria-label={t("Non lue")} />}
      </button>
      <button
        type="button"
        aria-label={t("Supprimer cette notification")}
        onClick={() => onDelete(n)}
        className="mr-1 rounded-full p-2 text-ink-400 transition hover:bg-ink-100 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </li>
  );
};

/**
 * Cloche de notifications, à la manière de Facebook :
 *  - pastille rouge avec le nombre de non-lues ;
 *  - filtres « Toutes / Non lues », sections « Nouvelles » et « Plus anciennes » ;
 *  - non-lues surlignées avec un point ; plein écran sur téléphone.
 */
const NotificationBell = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const { data: notifications } = useNotifications({ enabled: true });
  const markAll = useMarkAsRead();
  const markOne = useMarkSingleAsRead();
  const removeOne = useDeleteNotification();
  const removeAll = useDeleteAllNotifications();

  const list = useMemo(() => notifications || [], [notifications]);
  const unread = useMemo(() => list.filter((n) => !n.isRead).length, [list]);
  const visible = onlyUnread ? list.filter((n) => !n.isRead) : list;
  const isRecent = (n) => Date.now() - new Date(n.createdAt).getTime() < DAY_MS;
  const recent = visible.filter(isRecent);
  const older = visible.filter((n) => !isRecent(n));

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const openNotification = (n) => {
    if (!n.isRead) markOne.mutate(idOf(n));
    if (n.link) {
      setOpen(false);
      navigate(n.link);
    }
  };
  const remove = (n) => removeOne.mutate(idOf(n));
  const clearAll = () => {
    if (window.confirm(t("Supprimer toutes vos notifications ?"))) removeAll.mutate();
  };

  const section = (title, items) =>
    items.length > 0 && (
      <section className="px-2 pb-2">
        <h3 className="px-2 pb-1 pt-3 font-sans text-[15px] font-bold text-ink-950">{title}</h3>
        <ul className="space-y-0.5">
          {items.map((n) => <NotificationItem key={idOf(n)} notification={n} onOpen={openNotification} onDelete={remove} />)}
        </ul>
      </section>
    );

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={unread ? t("Notifications, {0} non lue{1}", unread, unread > 1 ? "s" : "") : t("Notifications")}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative"
      >
        <Bell className="h-[22px] w-[22px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E41E3F] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-surface">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-40 hidden sm:block" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label={t("Notifications")}
            className="fixed inset-0 z-50 flex flex-col bg-surface sm:absolute sm:inset-auto sm:right-0 sm:top-12 sm:max-h-[32rem] sm:w-[25rem] sm:rounded-2xl sm:border sm:border-ink-100 sm:shadow-lift"
            style={{ paddingTop: "var(--sat)" }}
          >
            <header className="flex items-center gap-1 px-2 pt-2 sm:px-3">
              <Button variant="ghost" size="icon" aria-label={t("Fermer")} className="sm:hidden" onClick={() => setOpen(false)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h2 className="flex-1 px-1 font-sans text-2xl font-bold text-ink-950">{t("Notifications")}</h2>
              {unread > 0 && (
                <Button variant="ghost" size="icon" aria-label={t("Tout marquer comme lu")} title={t("Tout marquer comme lu")} onClick={() => markAll.mutate()}>
                  <CheckCheck className="h-5 w-5" />
                </Button>
              )}
              {list.length > 0 && (
                <Button variant="ghost" size="icon" aria-label={t("Tout effacer")} title={t("Tout effacer")} onClick={clearAll} disabled={removeAll.isPending}>
                  <Trash2 className="h-5 w-5" />
                </Button>
              )}
            </header>

            <div className="flex gap-2 px-4 pb-1 pt-2" role="tablist" aria-label={t("Filtrer les notifications")}>
              {[[t("Toutes"), false], [t("Non lues"), true]].map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={onlyUnread === value}
                  onClick={() => setOnlyUnread(value)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${onlyUnread === value ? "bg-coral/15 text-coral" : "text-ink-700 hover:bg-ink-100"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto" style={{ paddingBottom: "calc(var(--sab) + 1rem)" }}>
              {visible.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink-100 text-ink-500"><Bell className="h-7 w-7" /></span>
                  <p className="mt-4 font-semibold text-ink-900">{onlyUnread ? t("Tout est lu") : t("Aucune notification")}</p>
                  <p className="mt-1 text-sm text-ink-500">{t("Vos billets, rappels et nouveautés apparaîtront ici.")}</p>
                </div>
              ) : (
                <>
                  {section(t("Nouvelles"), recent)}
                  {section(t("Plus anciennes"), older)}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
