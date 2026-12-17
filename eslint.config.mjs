import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Browser-drawn controls ignore Luma (OS menus, browser calendar, "Choose file"). Screens use the
// components in src/components/ui instead; only those components may wrap the native elements.
const nativeControls = [
  {
    selector: "JSXOpeningElement[name.name='select']",
    message: "Use <Select> from @/components/ui/select instead of a native <select>.",
  },
  {
    selector:
      "JSXOpeningElement[name.name=/^(input|Input)$/]:has(JSXAttribute[name.name='type'][value.value=/^(date|datetime-local|month|week)$/])",
    message: "Use <DatePicker> from @/components/ui/date-picker instead of a native date input.",
  },
  {
    selector: "JSXOpeningElement[name.name=/^(input|Input)$/]:has(JSXAttribute[name.name='type'][value.value='time'])",
    message: "Use <TimeField> from @/components/ui/time-field instead of a native time input.",
  },
  {
    selector: "JSXOpeningElement[name.name=/^(input|Input)$/]:has(JSXAttribute[name.name='type'][value.value='file'])",
    message: "Use <FileField> from @/components/ui/file-field instead of a native file input.",
  },
  {
    selector: "JSXOpeningElement[name.name=/^(details|summary)$/]",
    message: "Native <details> draws a browser marker. Use a button with aria-expanded and a Lucide chevron.",
  },
];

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
        ...nativeControls,
      ],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/app/**", "src/components/ui/**"],
    rules: { "no-restricted-syntax": ["error", ...nativeControls] },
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
