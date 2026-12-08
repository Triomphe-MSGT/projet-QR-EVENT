import { useInfiniteQuery } from "@tanstack/react-query";
import { getFeedPage } from "../services/eventService";

const PAGE_SIZE = 10;

/**
 * Fil sans fin : quand le serveur n'a plus de page, on repart de la première.
 * Chaque tour reçoit un numéro (`round`) pour que les clés d'affichage restent uniques.
 */
export const useFeed = () =>
  useInfiniteQuery({
    queryKey: ["events", "feed"],
    initialPageParam: { page: 1, round: 0 },
    queryFn: async ({ pageParam }) => ({ ...(await getFeedPage({ page: pageParam.page, limit: PAGE_SIZE })), round: pageParam.round }),
    getNextPageParam: (last) => {
      if (!last.total) return undefined; // fil vide : rien à recommencer
      return last.hasMore ? { page: last.page + 1, round: last.round } : { page: 1, round: last.round + 1 };
    },
    staleTime: 60 * 1000,
  });
