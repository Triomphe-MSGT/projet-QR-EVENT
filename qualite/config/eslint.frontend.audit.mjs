// Règles ESLint de l'AUDIT du frontend : identiques pour l'avant et l'après.
// Les plugins sont chargés depuis frontend/node_modules.
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(path.resolve(here, "../../frontend/package.json"));
const js = req("@eslint/js");
const globals = req("globals");
const reactHooks = req("eslint-plugin-react-hooks");
const sonarjs = req("eslint-plugin-sonarjs");

export default [
  { ignores: ["**/node_modules/**", "**/dist/**", "**/*.test.*", "**/tests/**"] },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ["**/*.{js,jsx}"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]", argsIgnorePattern: "^_" }],
      complexity: ["warn", 10],
      "max-lines-per-function": ["warn", { max: 150, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", 3],
      "sonarjs/cognitive-complexity": ["warn", 15],
    },
  },
];
