import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts"],
  },
  // Pureza do domínio: src/dominio/ não importa infra, aplicação nem framework.
  // Correção da especificação técnica §4.1, §4.6 e §5.1, verificada em todo commit.
  {
    files: ["src/dominio/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/infra",
                "@/infra/*",
                "@/aplicacao",
                "@/aplicacao/*",
                "**/infra/*",
                "**/aplicacao/*",
                "next",
                "next/*",
                "@prisma/client",
                "fs",
                "node:*",
              ],
              message:
                "src/dominio/ é puro: sem I/O, sem infra, sem framework. Recebe dados, devolve dados.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
