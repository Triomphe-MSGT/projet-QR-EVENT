// Configuration ESLint du backend (règles de qualité alignées sur l'audit)
const js = require("@eslint/js");
const globals = require("globals");
const sonarjs = require("eslint-plugin-sonarjs");

module.exports = [
  { ignores: ["node_modules/**", "coverage/**", "dist/**", "uploads/**"] },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      complexity: ["warn", 10],
      "max-lines-per-function": ["warn", { max: 50, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", 3],
      "no-console": "warn",
      "sonarjs/cognitive-complexity": ["warn", 15],
    },
  },
  {
    // Les tests et scripts peuvent être longs et répétitifs par nature
    files: ["tests/**", "requests/**", "scripts/**"],
    rules: {
      "max-lines-per-function": "off",
      "sonarjs/no-duplicate-string": "off",
      "no-console": "off",
    },
  },
];
