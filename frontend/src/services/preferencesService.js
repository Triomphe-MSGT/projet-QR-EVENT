import api from "../slices/axiosInstance";

/** Centres d'intérêt de l'utilisateur connecté → { categories: [id], minimum } */
export const getMyPreferences = async () => {
  const { data } = await api.get("/users/me/preferences");
  return data;
};

/** Enregistre les centres d'intérêt (au moins `minimum` catégories). */
export const updateMyPreferences = async (categories) => {
  const { data } = await api.put("/users/me/preferences", { categories });
  return data;
};
