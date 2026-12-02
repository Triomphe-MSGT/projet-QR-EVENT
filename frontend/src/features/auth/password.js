/** Règle du mot de passe : 8 caractères minimum, une majuscule, un chiffre, un caractère spécial. */
const PASSWORD_RULE = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;

export const isStrongPassword = (value) => PASSWORD_RULE.test(value);
