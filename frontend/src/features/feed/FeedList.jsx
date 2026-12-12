import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { Loader2, PlaySquare } from "lucide-react";
import { EmptyState } from "../../components/ui/States";
import FeedPost from "./FeedPost";
import { useFeed } from "../../hooks/useFeed";
import { getEventId } from "../events/utils/eventFormat";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/**
 * Le fil : publications à faire défiler sans fin (page « Fil » et vue « Fil » d'Explorer).
 * Ordre : catégories préférées et dates proches d'abord, puis le reste ; au bout, le fil recommence.
 * `emptyAction` : bouton affiché quand le fil est vide (par défaut, retour à Explorer).
 */
const FeedList = ({ emptyAction }) => {
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed();
  const sentinel = useRef(null);

  const posts = useMemo(
    () => (data?.pages || []).flatMap((page) => (page.items || []).map((event) => ({ event, key: `${page.round}-${getEventId(event)}` }))),
    [data]
  );

  // Charge la suite quand le bas du fil devient visible
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && !isFetchingNextPage && fetchNextPage(),
      { rootMargin: "800px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-coral" /></div>;
  if (isError) {
    return (
      <EmptyState
        icon={PlaySquare}
        title={t("Impossible de charger le fil")}
        text={t("Vérifiez votre connexion puis réessayez.")}
        action={<Button onClick={() => refetch()}>{t("Réessayer")}</Button>}
      />
    );
  }
  if (posts.length === 0) {
    return (
      <EmptyState
        icon={PlaySquare}
        title={t("Rien à afficher pour le moment")}
        text={t("Les prochains événements publiés apparaîtront ici.")}
        action={emptyAction ?? <Button asChild><Link to="/events">{t("Retour à Explorer")}</Link></Button>}
      />
    );
  }
  return (
    <>
      {posts.map(({ event, key }) => <FeedPost key={key} event={event} />)}
      <div ref={sentinel} className="flex justify-center py-8" aria-hidden="true">
        {isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-ink-400" />}
      </div>
    </>
  );
};

export default FeedList;
