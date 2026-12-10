import { tanstackConfig } from "@tanstack/eslint-config"

const noFeatureImports = {
  group: ["@/features/**", "@/routes/**", "**/features/**", "**/routes/**"],
  message: "Shared code must not import features or routes.",
}

export default [
  ...tanstackConfig,
  {
    rules: {
      "import/no-cycle": "off",
      "import/order": "off",
      "sort-imports": "off",
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/require-await": "off",
      "pnpm/json-enforce-catalog": "off",
    },
  },
  {
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name=/^button$|Button$|Action$/] > JSXAttribute[name.name='aria-busy']",
          message:
            "A pending button uses disabled with focusableWhenDisabled; aria-busy marks regions.",
        },
      ],
    },
  },
  {
    files: ["src/{components,hooks,lib,data,server}/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noFeatureImports] }],
    },
  },
  {
    files: ["src/{lib,data,server}/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            noFeatureImports,
            {
              group: [
                "@/components/**",
                "@/hooks/**",
                "**/components/**",
                "**/hooks/**",
              ],
              message: "Data, server, and lib code must not import UI.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/routes/**", "**/routes/**"],
              message: "Features must not import routes.",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: [
      "eslint.config.js",
      ".output/**",
      ".playwright-cli/**",
      ".prettierrc",
    ],
  },
]
