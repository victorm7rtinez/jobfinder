import path from "node:path";
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const tsconfigRootDir = path.resolve(import.meta.dirname);

export default tseslint.config(
  {
    ignores: ["dist", "node_modules"]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        project: "./tsconfig.json",
        tsconfigRootDir
      }
    },
    rules: {
      "@typescript-eslint/explicit-function-return-type": "off"
    }
  }
);
