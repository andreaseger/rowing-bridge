// Lightweight ESLint flat config for TypeScript + React + Prettier
// ESM file because package.json has "type": "module"
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import importPlugin from "eslint-plugin-import";
import prettier from "eslint-plugin-prettier";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import unusedImports from "eslint-plugin-unused-imports";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: ["node_modules/**", "dist/**", "build/**", "coverage/**", "bun.lockb"],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parser: tseslint.parser,
      globals: {
        // Bun runtime
        Bun: "readonly",
        // Testing globals (bun:test)
        test: "readonly",
        expect: "readonly",
      },
    },
    settings: {
      react: { version: "detect" },
    },
    plugins: {
      react,
      "react-hooks": reactHooks,
      import: importPlugin,
      prettier,
      "unused-imports": unusedImports,
    },
    rules: {
      // React modern JSX transform
      "react/react-in-jsx-scope": "off",
      "react/jsx-uses-react": "off",

      // Hooks rules
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      // Import hygiene
      "import/order": [
        "warn",
        {
          groups: [
            ["builtin", "external"],
            ["internal", "parent", "sibling", "index"],
          ],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],

      // Prefer plugin to catch and remove unused imports
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          ignoreRestSiblings: true,
          varsIgnorePattern: "^_",
        },
      ],

      "@typescript-eslint/naming-convention": [
        "error",

        // Variables: camelCase or UPPER_CASE (for constants)
        {
          selector: "variableLike",
          format: ["camelCase", "UPPER_CASE"],
          leadingUnderscore: "allow",
        },

        // Functions: camelCase (function-valued variables may be PascalCase for components)
        { selector: "function", format: ["camelCase", "PascalCase"] },

        // Type-like: PascalCase
        { selector: "typeLike", format: ["PascalCase"] },

        // Properties: prefer camelCase but allow snake_case (useful for API/DB)
        {
          selector: "property",
          format: ["camelCase", "snake_case", "UPPER_CASE"],
          leadingUnderscore: "allow",
        },

        // Parameters: camelCase, allow leading underscore for unused params
        { selector: "parameter", format: ["camelCase"], leadingUnderscore: "allow" },

        // Enum members: PascalCase or UPPER_CASE
        { selector: "enumMember", format: ["PascalCase", "UPPER_CASE"] },
      ],

      // Keep lint lightweight for this project
      "@typescript-eslint/no-explicit-any": "off",
      "no-empty": "off",

      // Prettier formatting as lint errors
      "prettier/prettier": "error",
    },
  },
  {
    files: ["**/*.config.js", "eslint.config.js", ".eslintrc.*", "vite.config.ts"],
    rules: {
      "@typescript-eslint/naming-convention": "off",
    },
  },
  {
    files: ["_docs_archive/**", "_refs/**", "dist/**", "build.ts"],
    rules: {
      "@typescript-eslint/naming-convention": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
      },
    },
  },
);
