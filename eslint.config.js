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
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name=/^button$|Button$|Action$/] > JSXAttribute[name.name='aria-busy']",
          message:
            "A button waiting on a request takes pending; aria-busy marks regions.",
        },
        {
          selector:
            "JSXOpeningElement[name.name=/^(Button|IconButton|AlertDialogAction)$/] > JSXAttribute[name.name='disabled'] :matches(Identifier[name=/^(pending|busy|committing|submitting|isSubmitting|refreshing|loading|isLoading|opening|mutationPending|isFetching)$/], MemberExpression > Identifier.property[name=/^(isPending|pending|isFetching|isFetchingNextPage)$/])",
          message:
            "Pass request state to the button's pending prop, not disabled, so the button keeps focus.",
        },
        {
          selector:
            "JSXElement[openingElement.name.name=/^(Button|IconButton|AlertDialogAction)$/]:has(JSXOpeningElement[name.name=/PendingIcon$/]) > JSXOpeningElement:not(:has(JSXAttribute[name.name='pending']))",
          message:
            "A button that shows a pending icon takes the pending prop, so the button keeps focus.",
        },
        {
          selector:
            "JSXOpeningElement[name.name=/^(Button|InputGroupButton)$/] > JSXAttribute[name.name='size'][value.value=/^(icon|icon-xs|icon-sm|icon-circle|table-action)$/]",
          message:
            "An icon-only button is an IconButton, which gives it a label and a tooltip.",
        },
        {
          selector:
            ":matches(JSXAttribute[name.name=/^(id|htmlFor|triggerId)$/] > JSXExpressionContainer, Property[key.name='id'], LogicalExpression) > MemberExpression[object.name='field'][property.name='name'], TemplateLiteral[quasis.0.value.raw=''][expressions.0.object.name='field'][expressions.0.property.name='name']",
          message:
            "Field ids repeat across forms on one page; use fieldControlId(field).",
        },
        {
          selector:
            "Literal[value='Try again'], JSXText[value=/^\\s*Try again\\s*$/]",
          message:
            "A button that repeats a failed request reads Retry; Try again is for sentences.",
        },
        {
          selector:
            "BinaryExpression[operator=/^[<>]=?$/][left.property.name='length'][right.type='Literal'][right.value!=0]:matches([left.object.name=/[qQ]uery$/], [left.object.callee.object.property.name='query']), Property[key.name=/^(q|query)$/] CallExpression[callee.property.name='min'][arguments.0.type='Literal']",
          message:
            "Search queries share one minimum length; use searchMinQueryLength from @/lib/search.",
        },
        {
          selector:
            "JSXAttribute[name.name='viewTransition'], Property[key.name=/^(defaultViewTransition|viewTransition)$/]",
          message:
            "Navigation is instant; use withViewTransition only for in-page changes.",
        },
        {
          selector:
            "ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name='lazy'], MemberExpression[object.name='React'][property.name='lazy']",
          message:
            "Load components on demand with lazyNamed, which gives each its own Suspense boundary.",
        },
        {
          selector: "CallExpression[callee.name='notifyError']",
          message:
            "Errors stay inline next to the action; notifyError is only for a failure nothing on screen owns.",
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
            {
              group: ["@/components/ui/table"],
              message:
                "Feature tables render through DataTable (DirectoryCollectionTable or ResourceCollectionTable).",
            },
          ],
        },
      ],
    },
  },
  {
    // Tables not yet on DataTable; remove each file as it moves.
    files: [
      "src/features/account-profile/account-sign-in-methods-card.tsx",
      "src/features/account-profile/api-keys-section.tsx",
      "src/features/account-profile/sessions-section.tsx",
      "src/features/account-profile/sign-in-history-section.tsx",
      "src/features/admin/user-detail.tsx",
      "src/features/admin/users-page.tsx",
      "src/features/dataset-files/dataset-files-card.tsx",
      "src/features/dataset-files/deleted-files-section.tsx",
      "src/features/dataset-processing/dataset-processing-page.tsx",
      "src/features/dataset-processing/postprocessing-card.tsx",
      "src/features/deletion-requests/deletion-audit-queue.tsx",
      "src/features/deletion-requests/deletion-request-queue.tsx",
      "src/features/deletion-requests/deletion-request-table.tsx",
      "src/features/join-requests/join-request-review.tsx",
      "src/features/service-accounts/service-accounts-page.tsx",
      "src/features/workers/worker-deployment-page.tsx",
      "src/features/workers/workers-page.tsx",
    ],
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
