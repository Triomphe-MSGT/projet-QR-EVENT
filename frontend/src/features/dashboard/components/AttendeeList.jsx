import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Search, Trash2, UserX } from "lucide-react";
import Avatar from "../../../components/ui/Avatar";
import { getAttendees } from "../../../services/eventService";
import { Button } from "@/components/ui/button";
import { t, LOCALE } from "@/i18n";

const timeOf = (date) => (date ? new Date(date).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }) : "");

/**
 * Liste des inscrits, à la manière d'un répertoire WhatsApp :
 * photo ronde, nom, état de l'entrée. Ni e-mail ni téléphone (données personnelles).
 */
const AttendeeList = ({ eventId, onRemove, removing }) => {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: attendees, isLoading, isError } = useQuery({
    queryKey: ["event", eventId, "attendees"],
    queryFn: () => getAttendees(eventId),
    enabled: Boolean(eventId),
  });

  const list = attendees || [];
  const checkedIn = list.filter((a) => a.checkedIn).length;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((a) => (filter === "all" || (filter === "in" ? a.checkedIn : !a.checkedIn)) && (!q || String(a.nom || "").toLowerCase().includes(q)));
  }, [list, query, filter]);

  if (isLoading) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-ink-400" /></div>;
  if (isError) return <p className="py-8 text-center text-sm text-red-700">{t("Impossible de charger les inscrits.")}</p>;
  if (!list.length) {
    return (
      <div className="flex flex-col items-center py-10 text-center text-sm text-ink-500">
        <UserX className="mb-2 h-6 w-6" />{" "}{t("Personne n'est encore inscrit.")}
      </div>
    );
  }

  const tabs = [
    ["all", t("Tous ({0})", list.length)],
    ["in", t("Entrés ({0})", checkedIn)],
    ["out", t("Pas encore ({0})", list.length - checkedIn)],
  ];

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Rechercher un inscrit")}
          aria-label={t("Rechercher un inscrit")}
          className="h-10 w-full rounded-full bg-ink-100 pl-10 pr-4 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:ring-2 focus:ring-coral/40"
        />
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" role="tablist" aria-label={t("Filtrer les inscrits")}>
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${filter === key ? "bg-coral/15 text-coral" : "bg-ink-100 text-ink-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="mt-2">
        {visible.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-2">
            <Avatar user={a} size={48} />
            <div className="min-w-0 flex-1 border-b border-ink-100 py-2">
              <p className="truncate text-[16px] font-medium text-ink-950">{a.nom || t("Participant")}</p>
              <p className={`flex items-center gap-1 text-[13px] ${a.checkedIn ? "text-emerald-700" : "text-ink-500"}`}>
                {a.checkedIn ? (
                  <><CheckCircle2 className="h-3.5 w-3.5" />{" "}{t("Entré")}{a.checkedInAt ? t(" à {0}", timeOf(a.checkedInAt)) : ""}</>
                ) : (
                  t("Inscrit, pas encore entré")
                )}
              </p>
            </div>
            {onRemove && (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label={t("Retirer {0}", a.nom)}
                className="h-9 w-9 text-ink-400 hover:bg-red-50 hover:text-red-600"
                disabled={removing}
                onClick={() => onRemove(a.id, a.nom)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </li>
        ))}
        {!visible.length && <li className="py-8 text-center text-sm text-ink-500">{t("Aucun résultat.")}</li>}
      </ul>
    </div>
  );
};

export default AttendeeList;
