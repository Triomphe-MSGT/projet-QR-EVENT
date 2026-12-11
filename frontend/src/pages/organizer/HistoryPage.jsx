import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, History, Loader2, Trash2, Users } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { EmptyState } from "../../components/ui/States";
import { deleteHistoryItem, getHistory } from "../../services/eventService";
import { Button } from "@/components/ui/button";
import { t, LOCALE } from "@/i18n";

const KEY = ["events", "history"];
const formatDate = (d) => (d ? new Date(d).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" }) : "");

/**
 * Historique de l'organisateur : 2 jours après sa fin, un événement quitte le site
 * et il n'en reste ici qu'un résumé (dates, lieu, inscrits, présents), qu'on peut supprimer.
 */
const HistoryPage = () => {
  const queryClient = useQueryClient();
  const { data: items, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: getHistory });
  const remove = useMutation({
    mutationFn: deleteHistoryItem,
    onSuccess: (id) => queryClient.setQueryData(KEY, (list = []) => list.filter((i) => i.id !== id)),
  });

  const confirmRemove = (item) => {
    if (window.confirm(t("Supprimer « {0} » de votre historique ? Cette action est définitive.", item.name))) remove.mutate(item.id);
  };

  return (
    <MainLayout title={t("Historique")}>
      <div className="mx-auto max-w-2xl">
        <h1 className="page-title hidden md:block">{t("Historique")}</h1>
        <p className="mt-1 text-sm text-ink-500">
          {t("Deux jours après leur fin, vos événements quittent le site. Leur résumé reste ici.")}
        </p>

        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-coral" /></div>
        ) : isError ? (
          <EmptyState icon={History} title={t("Impossible de charger l'historique")} text={t("Vérifiez votre connexion.")} action={<Button onClick={() => refetch()}>{t("Réessayer")}</Button>} />
        ) : !items?.length ? (
          <EmptyState icon={History} title={t("Aucun événement terminé")} text={t("Vos événements apparaîtront ici deux jours après leur fin.")} />
        ) : (
          <ul className="mt-5 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-500">
                  <CalendarCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink-950">{item.name}</p>
                  <p className="truncate text-[13px] text-ink-500">
                    {formatDate(item.startDate)}{item.city ? `, ${item.city}` : ""}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[13px] text-ink-700">
                    <Users className="h-3.5 w-3.5" /> {item.stats?.registered ?? 0} inscrits, {item.stats?.attended ?? 0}{" "}{t("présents")}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("Supprimer « {0} » de l'historique", item.name)}
                  disabled={remove.isPending && remove.variables === item.id}
                  onClick={() => confirmRemove(item)}
                  className="text-ink-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </MainLayout>
  );
};

export default HistoryPage;
