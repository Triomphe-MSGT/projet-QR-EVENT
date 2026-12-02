// Configuration ESLint utilisée UNIQUEMENT pour l'audit (mêmes règles avant/après).
// Elle est volontairement indépendante de eslint.config.js pour pouvoir
// auditer aussi la version de référence, qui n'avait pas de configuration.
const path = require("path");
const backend = path.resolve(__dirname, "..");
const req = (m) => require(require.resolve(m, { paths: [backend] }));

const js = req("@eslint/js");
const globals = req("globals");
const sonarjs = req("eslint-plugin-sonarjs");

module.exports = [
  { ignores: ["**/node_modules/**", "**/coverage/**", "**/qualite/**", "**/tests/**", "**/requests/**"] },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: { ...globals.node, ...globals.jest } },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      complexity: ["warn", 10],
      "max-lines-per-function": ["warn", { max: 50, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", 3],
      "no-console": "warn",
      "sonarjs/cognitive-complexity": ["warn", 15],
    },
  },
];
