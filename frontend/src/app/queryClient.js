import { QueryClient } from "@tanstack/react-query";

// axiosInstance réessaie déjà quand le serveur se réveille : pas de second cycle ici,
// et inutile de redemander ce que le serveur a refusé (4xx).
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: (count, error) => error?.response?.status === 500 && count < 2 } },
});
