import { useQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { getEventRevenue } from "@/services/paymentService";
import { formatPrice } from "@/features/events/utils/eventFormat";
import { t } from "@/i18n";

/** Recettes d'un événement payant : billets vendus et total encaissé. */
const EventRevenue = ({ eventId }) => {
  const { data } = useQuery({
    queryKey: ["revenue", eventId],
    queryFn: () => getEventRevenue(eventId),
    staleTime: 60 * 1000,
  });
  if (!data) return null;
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <Wallet className="h-3.5 w-3.5" /> {data.ticketsSold} vendu{data.ticketsSold > 1 ? "s" : ""} · {data.total > 0 ? formatPrice(data.total) : t("0 F")}
    </span>
  );
};

export default EventRevenue;
