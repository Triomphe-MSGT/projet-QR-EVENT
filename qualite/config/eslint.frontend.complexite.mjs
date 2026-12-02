// Relève la complexité et la longueur de chaque fonction/composant du frontend.
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const globals = createRequire(path.resolve(here, "../../frontend/package.json"))("globals");

export default [
  { ignores: ["**/*.test.*", "**/tests/**"] },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      complexity: ["warn", 0],
      "max-lines-per-function": ["warn", { max: 0, skipBlankLines: true, skipComments: true }],
    },
  },
];
