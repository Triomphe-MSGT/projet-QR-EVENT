import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, Mail, MessageCircle, Phone, Search, Wallet, X } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { EmptyState, Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/features/events/utils/eventFormat";
import { decidePaymentRequest, getEventPaymentRequests } from "@/services/paymentService";

const STATUS = {
  PENDING: { label: "À valider", className: "bg-orange-100 text-orange-800" },
  ACCEPTED: { label: "Validé · billet envoyé", className: "bg-emerald-100 text-emerald-800" },
  REFUSED: { label: "Refusé", className: "bg-red-50 text-red-700" },
  CANCELLED: { label: "Retiré par l'acheteur", className: "bg-ink-100 text-ink-600" },
};

const FILTERS = [
  { key: "PENDING", label: "À valider" },
  { key: "ACCEPTED", label: "Validés" },
  { key: "REFUSED", label: "Refusés" },
  { key: "all", label: "Tous" },
];

const Stat = ({ label, value, tone = "" }) => (
  <div className="rounded-2xl bg-surface p-3 text-center shadow-card">
    <p className={`font-display text-2xl font-extrabold ${tone}`}>{value}</p>
    <p className="text-xs text-ink-500">{label}</p>
  </div>
);

const when = (date) =>
  new Date(date).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

/**
 * « Paiements à valider » d'un événement payant (mode WhatsApp).
 * L'organisateur discute avec l'acheteur sur WhatsApp, reçoit l'argent, puis valide :
 * le billet QR est alors émis et envoyé automatiquement.
 */
const PaymentRequestsPage = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["paymentRequests", id],
    queryFn: () => getEventPaymentRequests(id),
    refetchInterval: 30000, // nouvelles demandes sans recharger la page
  });
  const [filter, setFilter] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const decide = useMutation({
    mutationFn: decidePaymentRequest,
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["paymentRequests", id] });
      queryClient.invalidateQueries({ queryKey: ["myOrganizedEvents"] });
      setNotice(vars.action === "approve" ? "Validé : le billet a été envoyé à l'acheteur (dans « Billets » et par e-mail)." : "Demande refusée : l'acheteur a été prévenu.");
    },
    onError: (err) => alert(err.response?.data?.error || err.message),
  });

  const items = data?.items || [];
  const counts = data?.counts || {};
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return items
      .filter((i) => filter === "all" || i.status === filter)
      .filter(
        (i) =>
          !q ||
          i.buyer.name.toLowerCase().includes(q) ||
          (i.reference || "").toLowerCase().includes(q) ||
          (digits && (i.buyer.phone || "").replace(/\D/g, "").includes(digits)) ||
          (i.buyer.email || "").toLowerCase().includes(q)
      );
  }, [items, filter, search]);

  const approve = (item) => {
    const ok = window.confirm(
      `Confirmez-vous avoir reçu ${formatPrice(item.amount)} de ${item.buyer.name} (référence ${item.reference}) ?\n\nSon billet lui sera envoyé tout de suite. Cette action ne peut pas être annulée.`
    );
    if (ok) decide.mutate({ transactionId: item.transactionId, action: "approve" });
  };
  const refuse = (item) => {
    const note = window.prompt(`Refuser la demande de ${item.buyer.name} ?\nMotif montré à l'acheteur (facultatif) :`, "");
    if (note === null) return;
    decide.mutate({ transactionId: item.transactionId, action: "refuse", note });
  };
  const busy = (item) => decide.isPending && decide.variables?.transactionId === item.transactionId;

  return (
    <MainLayout title="Paiements à valider">
      <div className="mx-auto max-w-4xl">
        <Button asChild variant="ghost" className="-ml-3 mb-2"><Link to="/dashboard"><ArrowLeft /> Tableau de bord</Link></Button>
        <h1 className="page-title">Paiements à valider</h1>
        {data?.event && <p className="mt-1 text-sm text-ink-500">{data.event.name}</p>}

        <ol className="mt-4 grid gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-ink-700 sm:grid-cols-3">
          <li><strong>1.</strong> L'acheteur vous écrit sur WhatsApp avec sa <strong>référence</strong>.</li>
          <li><strong>2.</strong> Vous convenez du paiement et vérifiez que l'argent est bien arrivé.</li>
          <li><strong>3.</strong> Vous touchez <strong>Valider</strong> : son billet QR lui est envoyé.</li>
        </ol>

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <EmptyState title="Liste indisponible" text={error?.response?.data?.error || "Seul l'organisateur de cet événement peut voir ses paiements."} />
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="À valider" value={counts.PENDING || 0} tone={counts.PENDING ? "text-orange-600" : ""} />
              <Stat label="Validés" value={counts.ACCEPTED || 0} tone="text-emerald-700" />
              <Stat label="Encaissé (déclaré)" value={formatPrice(data?.totalValidated || 0)} />
              <Stat label="Places restantes" value={data?.event?.placesLeft ?? "Illimité"} />
            </div>

            {notice && (
              <p role="status" className="mt-4 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900">
                {notice} <button type="button" className="ml-2 underline" onClick={() => setNotice("")}>OK</button>
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrer les demandes">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === f.key ? "bg-inverse text-inverse-foreground" : "bg-ink-100 text-ink-700"}`}
                  >
                    {f.label}{f.key !== "all" && counts[f.key] ? ` (${counts[f.key]})` : ""}
                  </button>
                ))}
              </div>
              <div className="relative sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <Input className="pl-9" placeholder="Nom, téléphone, référence…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher" />
              </div>
            </div>

            {list.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title={filter === "PENDING" ? "Aucune demande à valider" : "Aucune demande ici"}
                text={filter === "PENDING" ? "Les nouvelles demandes de billet apparaîtront ici. Vous êtes aussi prévenu par notification et par e-mail." : undefined}
              />
            ) : (
              <ul className="mt-4 space-y-3">
                {list.map((item) => {
                  const status = STATUS[item.status] || STATUS.PENDING;
                  return (
                    <li key={item.transactionId} className="card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">{item.buyer.name}</p>
                          <p className="mt-0.5 text-sm text-ink-500">
                            <span className="font-mono font-semibold tracking-wider text-ink-800">{item.reference}</span> · {formatPrice(item.amount)} · {when(item.createdAt)}
                          </p>
                          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-600">
                            {item.buyer.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {item.buyer.phone}</span>}
                            {item.buyer.email && <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {item.buyer.email}</span>}
                          </p>
                          {item.decisionNote && <p className="mt-1 text-sm text-ink-500">Motif : {item.decisionNote}</p>}
                        </div>
                        <span className={`badge ${status.className}`}>{status.label}</span>
                      </div>

                      {item.status === "PENDING" && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {item.whatsappUrl && (
                            <Button asChild variant="outline" size="sm">
                              <a href={item.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="text-[#25D366]" /> WhatsApp</a>
                            </Button>
                          )}
                          <Button size="sm" onClick={() => approve(item)} disabled={busy(item)}>
                            {busy(item) ? <Loader2 className="animate-spin" /> : <Check />} Valider : paiement reçu
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => refuse(item)} disabled={busy(item)} className="text-red-700">
                            <X /> Refuser
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default PaymentRequestsPage;
