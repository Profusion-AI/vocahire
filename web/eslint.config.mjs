import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
<<<<<<< HEAD
  ...compat.extends("next/core-web-vitals", "next/typescript"),
=======
  { ignores: ["src/generated/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    /* Test files often use untyped mocks and console statements.
       Loosen specific rules only within the test directory while still
       requiring strict linting elsewhere. */
    files: ["src/__tests__/**"],
    linterOptions: { reportUnusedDisableDirectives: false },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/rules-of-hooks": "off",
      "react-hooks/exhaustive-deps": "off",
      "no-console": "off"
    }
  }
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
];

export default eslintConfig;
