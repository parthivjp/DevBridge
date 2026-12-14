const parser = require("@typescript-eslint/parser");
const plugin = require("@typescript-eslint/eslint-plugin");

module.exports = [
  {
    files: ["**/*.ts"],
    languageOptions: { parser, parserOptions: { project: "./tsconfig.json" } },
    plugins: { "@typescript-eslint": plugin },
    rules: {
      "@typescript-eslint/no-explicit-any": "error"
    }
  }
];
