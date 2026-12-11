import api from "../slices/axiosInstance";
import { t } from "@/i18n";

/** Session à enregistrer dans Redux après une connexion réussie. */
const toSession = ({ token, user }) => ({
  user: { nom: user.nom, email: user.email, role: user.role, id: user.id || user._id },
  token,
});

/**
 * Erreur lisible pour l'interface. Pour un compte non vérifié, err.code vaut
 * "EMAIL_NOT_VERIFIED" et err.email contient l'adresse à confirmer.
 */
const toAuthError = (err, fallback) => {
  const data = err.response?.data || {};
  const error = new Error(err.response ? data.message || data.error || fallback : t("Serveur injoignable. Vérifiez votre connexion."));
  error.code = data.code;
  error.email = data.email;
  error.retryIn = data.retryIn;
  error.status = err.response?.status;
  return error;
};

const authService = {
  login: async (email, password) => {
    try {
      const res = await api.post(`/auth/login`, { email, password });
      return toSession(res.data);
    } catch (err) {
      throw toAuthError(err, t("Email ou mot de passe incorrect"));
    }
  },

  /**
   * Inscription : le serveur envoie un code à 6 chiffres par e-mail.
   * Aucune session n'est ouverte tant que l'adresse n'est pas confirmée (voir verifyEmail).
   * @returns {Promise<{ email: string, retryIn: number }>}
   */
  register: async (userData) => {
    try {
      const formData = new FormData();
      formData.append("nom", userData.nom);
      formData.append("email", userData.email);
      formData.append("password", userData.password);
      if (userData.image) formData.append("image", userData.image);

      const { data } = await api.post(`/auth/register`, formData);
      return { email: data.email, retryIn: data.retryIn };
    } catch (err) {
      throw toAuthError(err, t("Erreur lors de l'inscription"));
    }
  },

  /** Confirme l'adresse avec le code reçu ; ouvre la session. */
  verifyEmail: async (email, code) => {
    try {
      const res = await api.post(`/auth/verify-email`, { email, code });
      return toSession(res.data);
    } catch (err) {
      throw toAuthError(err, t("Code incorrect"));
    }
  },

  /** Renvoie un code (le serveur impose un délai entre deux envois). */
  resendCode: async (email) => {
    try {
      const { data } = await api.post(`/auth/resend-code`, { email });
      return { retryIn: data.retryIn ?? 60 };
    } catch (err) {
      throw toAuthError(err, t("Impossible de renvoyer le code"));
    }
  },

  // ------------------------
  // Google Login
  // ------------------------
  googleLogin: async (googleToken) => {
    try {
      const res = await api.post(`/auth/google`, { token: googleToken });
      return { ...toSession(res.data), isNewAccount: Boolean(res.data.isNewAccount) };
    } catch (err) {
      throw toAuthError(err, t("Connexion Google impossible"));
    }
  },
};

export const forgotPassword = async (email) => {
  const response = await api.post("/auth/forgot-password", { email });
  return response.data;
};

export const resetPassword = async (token, newPassword) => {
  const response = await api.post("/auth/reset-password", {
    token,
    newPassword,
  });
  return response.data;
};

export default authService;
