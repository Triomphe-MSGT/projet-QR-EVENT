/**
 * Règle unique du mot de passe, partagée par l'inscription, la réinitialisation
 * et le changement de mot de passe. Doit rester identique à la règle du frontend
 * (frontend/src/features/auth/password.js).
 */
const PASSWORD_REGEX = /^(?=.*\p{L})(?=.*\d).{8,}$/u;

const PASSWORD_POLICY_MESSAGE =
  "Le mot de passe doit contenir au moins 8 caractères, avec au moins une lettre et un chiffre.";

const isValidPassword = (password) => typeof password === "string" && PASSWORD_REGEX.test(password);

module.exports = { PASSWORD_REGEX, PASSWORD_POLICY_MESSAGE, isValidPassword };
