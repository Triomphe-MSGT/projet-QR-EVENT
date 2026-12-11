import { t } from "@/i18n";

/**
 * Règle du mot de passe : 8 caractères minimum, avec au moins une lettre et un chiffre.
 * Volontairement simple : une règle trop stricte fait abandonner l'inscription sur mobile.
 * Doit rester identique à PASSWORD_REGEX côté serveur (controllers/auth/authController.js).
 */
const PASSWORD_RULE = /^(?=.*\p{L})(?=.*\d).{8,}$/u;

export const PASSWORD_HINT = t("8 caractères minimum, avec au moins une lettre et un chiffre.");

export const isStrongPassword = (value) => PASSWORD_RULE.test(value || "");
