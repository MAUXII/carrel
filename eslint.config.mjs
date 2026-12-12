import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // cacheComponents is on: Next 16 removed these route segment configs
    // (node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/index.md).
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[id.name=/^(dynamic|dynamicParams|revalidate|fetchCache|runtime)$/]",
          message:
            "Route segment config is not supported with cacheComponents. Use 'use cache', cacheLife or a Suspense boundary instead.",
        },
      ],
    },
  },
  {
    // E2E runs against E2E_BASE_URL (dev on 3000 or `next start` on 3001). Build URLs from page.url() or baseURL.
    files: ["e2e/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/localhost:\\d+|127\\.0\\.0\\.1:\\d+/]",
          message: "No hard-coded host in e2e. Use page.url(), baseURL or a relative path.",
        },
        {
          selector: "TemplateElement[value.raw=/localhost:\\d+|127\\.0\\.0\\.1:\\d+/]",
          message: "No hard-coded host in e2e. Use page.url(), baseURL or a relative path.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/**",
    ".agents/**",
  ]),
]);

export default eslintConfig;
