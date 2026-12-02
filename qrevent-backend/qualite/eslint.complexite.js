// Relève la complexité cyclomatique et la longueur de CHAQUE fonction (seuil 0).
const path = require("path");
const globals = require(require.resolve("globals", { paths: [path.resolve(__dirname, "..")] }));

module.exports = [
  {
    files: ["**/*.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: globals.node },
    rules: {
      complexity: ["warn", 0],
      "max-lines-per-function": ["warn", { max: 0, skipBlankLines: true, skipComments: true }],
    },
  },
];
