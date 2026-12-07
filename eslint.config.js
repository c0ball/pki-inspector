// SPDX-License-Identifier: Apache-2.0
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import boundaries from "eslint-plugin-boundaries";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const SPDX_LINE = "// SPDX-License-Identifier: Apache-2.0";

/** Every source file starts with the SPDX license identifier. */
const spdxHeaderRule = {
  meta: {
    type: "problem",
    fixable: "code",
    schema: [],
    messages: { missing: `The first line must be "${SPDX_LINE}".` },
  },
  create(context) {
    return {
      Program(node) {
        const firstLine = context.sourceCode.text.split(/\r?\n/u, 1)[0];
        if (firstLine !== SPDX_LINE) {
          context.report({
            node,
            loc: { line: 1, column: 0 },
            messageId: "missing",
            fix: (fixer) =>
              fixer.insertTextBeforeRange([0, 0], `${SPDX_LINE}\n`),
          });
        }
      },
    };
  },
};

export default defineConfig(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "corpus/**",
    ],
  },

  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // Configuration files and plain JavaScript are linted without type information.
  {
    files: ["**/*.js", "**/*.config.ts"],
    extends: [tseslint.configs.disableTypeChecked],
  },

  {
    files: ["**/*.{js,ts,tsx}"],
    plugins: { local: { rules: { "spdx-header": spdxHeaderRule } } },
    rules: {
      "local/spdx-header": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },

  // Browser code
  {
    files: ["apps/web/src/**/*.{ts,tsx}", "apps/web/design/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: { globals: globals.browser },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      // Strings from certificates are untrusted input: never render raw HTML.
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message:
            "Raw HTML is forbidden; certificate fields are untrusted input.",
        },
      ],
    },
  },

  // Node code: configuration, build helpers, tests that read files, generators
  {
    files: [
      "**/*.config.{js,ts}",
      "scripts/**",
      "tools/**",
      "apps/web/config/**",
      "apps/web/e2e/**",
      "packages/core/test/**",
    ],
    languageOptions: { globals: globals.node },
  },

  // Architectural boundaries (decision E1, S-01-7)
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "core", pattern: "packages/core/src" },
        { type: "core-test", pattern: "packages/core/test" },
        { type: "web", pattern: "apps/web/src" },
        { type: "web-design", pattern: "apps/web/design" },
        { type: "web-config", pattern: "apps/web/config" },
        { type: "web-e2e", pattern: "apps/web/e2e" },
        { type: "tools", pattern: "tools/*/src" },
        { type: "scripts", pattern: "scripts" },
      ],
      "import/resolver": {
        node: { extensions: [".ts", ".tsx", ".js"] },
      },
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            {
              from: { element: { type: "core" } },
              allow: { to: { element: { type: "core" } } },
            },
            {
              from: { element: { type: "core-test" } },
              allow: { to: { element: { types: ["core", "core-test"] } } },
            },
            {
              from: { element: { type: "web" } },
              allow: { to: { element: { type: "web" } } },
            },
            {
              // The design gallery uses the app; the app never uses the gallery.
              from: { element: { type: "web-design" } },
              allow: { to: { element: { types: ["web-design", "web"] } } },
            },
            {
              from: { element: { type: "web-config" } },
              allow: { to: { element: { type: "web-config" } } },
            },
            {
              from: { element: { type: "web-e2e" } },
              allow: { to: { element: { types: ["web-e2e", "web-config"] } } },
            },
            {
              // Corpus tools read certificates through the public API of the
              // core (`@pki-inspector/core`) to cross-check them with OpenSSL.
              from: { element: { type: "tools" } },
              allow: { to: { element: { types: ["tools", "core"] } } },
            },
            {
              from: { element: { type: "scripts" } },
              allow: { to: { element: { type: "scripts" } } },
            },
          ],
        },
      ],
    },
  },
);
