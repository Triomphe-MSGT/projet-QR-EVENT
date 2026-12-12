import MainLayout from "../../components/layout/MainLayout";
import FeedList from "../../features/feed/FeedList";
import { t } from "@/i18n";

/** Page « Fil » (/fil) : le même fil que la vue « Fil » d'Explorer, gardée pour les liens existants. */
const FeedPage = () => (
  <MainLayout noPadding title={t("Fil")}>
    <div className="mx-auto w-full max-w-xl sm:px-4 sm:pt-6">
      <FeedList />
    </div>
  </MainLayout>
);

export default FeedPage;
