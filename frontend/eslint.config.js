import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist", "android", "coverage", "playwright-report", "test-results"]),
  {
    // Fichiers de configuration exécutés par Node.js
    files: ["*.config.js", "e2e/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{js,jsx}", "**/*.test.{js,jsx}"],
    extends: [
      js.configs.recommended,
      reactHooks.configs["recommended-latest"],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.jest,
      },
      parserOptions: {
        ecmaVersion: "latest",
        ecmaFeatures: { jsx: true },
        sourceType: "module",
      },
    },
    rules: {
      "no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]", argsIgnorePattern: "^[A-Z_]" }],
      // Les composants shadcn/ui exportent aussi leurs variantes (cva) : autorisé explicitement
      "react-refresh/only-export-components": ["error", { allowConstantExport: true, allowExportNames: ["buttonVariants", "badgeVariants"] }],
    },
  },
]);
