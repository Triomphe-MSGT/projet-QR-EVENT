import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyPreferences, updateMyPreferences } from "../services/preferencesService";

export const PREFERENCES_KEY = ["preferences"];

/** Centres d'intérêt de l'utilisateur connecté (désactivé hors connexion). */
export const usePreferences = ({ enabled = true } = {}) =>
  useQuery({ queryKey: PREFERENCES_KEY, queryFn: getMyPreferences, enabled, staleTime: 5 * 60 * 1000 });

export const useUpdatePreferences = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMyPreferences,
    onSuccess: (data) => {
      queryClient.setQueryData(PREFERENCES_KEY, data);
      // Le fil dépend des préférences
      queryClient.invalidateQueries({ queryKey: ["events", "feed"] });
    },
  });
};
