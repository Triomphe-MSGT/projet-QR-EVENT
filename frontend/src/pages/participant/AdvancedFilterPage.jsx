import { Navigate, useLocation } from "react-router-dom";

/** Ancienne page de filtres : les filtres sont désormais un panneau de la page Explorer. */
const AdvancedFilterPage = () => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set("filters", "1");
  return <Navigate to={`/events?${params.toString()}`} replace />;
};

export default AdvancedFilterPage;
