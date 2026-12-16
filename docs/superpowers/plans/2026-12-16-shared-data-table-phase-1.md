# Shared data table, phase 1, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a shared `DataTable` built on TanStack Table and move the Data and Samples collection tables onto it, with column widths set by type and column fitting generated from the column definitions.

**Architecture:** Column definitions (`DataTableColumn`) carry header, kind, width in rem, drop priority and a content renderer. `DataTable` feeds them to TanStack Table (`useTable`, manual sorting, column visibility for page-omitted columns) and renders our existing `Table` primitives with a `<colgroup>`. Which columns fit is a scoped `<style>` of container queries computed from the widths, so the server renders the right columns and nothing is measured in JavaScript. Resizing, the column menu and saved layouts are phase 2.

**Tech Stack:** React 19, TanStack Start, TanStack Table 9.3.1 (`@tanstack/react-table`), Tailwind 4, Vitest (jsdom + Testing Library), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-shared-data-table-design.md`

## Global Constraints

- Pin `@tanstack/react-table` exactly (`9.3.1`), like the other TanStack packages in `package.json`.
- Widths are rem numbers; defaults by kind come from the existing tokens: action 3, numeric 6, status 7, text 9, person 10, date 10.5 (`--spacing-column-*` in `src/styles.css`).
- The card layout starts below `--container-table` (26rem); column fitting applies only at or above it.
- Keep semantic `<table>` markup, `kind` alignment, `SortableTableHead` and URL-driven sorting.
- Nothing animates on load (decision 0036); keep `useEnteringClassName` on rows.
- `npm run validate` and `npx playwright test` pass after every task; the first-load budget (460 kB gzip for `/hub/`) holds.
- No code comments unless the why is non-obvious; no em dashes in code, docs or commits.

## Review Focus

1. Pages that omit columns (project data without Project, grouped by owner or project): thresholds must be computed from the columns actually rendered, or columns drop too early. Test in Task 2.
2. Narrow containers below 26rem: the card layout must still show every rendered field with its label and no column-fitting rule may hide fields there. Test in Task 3.
3. Server and client must produce the same scope id and style text, or hydration warns and columns flicker. Test in Task 3 (`pageerror` is already recorded by `tests/fixtures.ts`; assert the style is in the server HTML).
4. Long names must still truncate in the primary column under `table-fixed`. Covered by the visual check in Task 3.
5. Rows must not re-render when unrelated state changes; keep row components memoized. Covered by keeping `memo` rows in Task 2.

---

### Task 1: Column model and fit styles

**Files:**

- Modify: `package.json`, `package-lock.json` (add `@tanstack/react-table` `9.3.1`)
- Create: `src/components/crucible/data-table/columns.ts`
- Test: `src/components/crucible/data-table/columns.test.ts`

**Interfaces:**

- Produces:
  - `type DataTableColumnKind = "name" | "text" | "person" | "date" | "status" | "numeric" | "action"`
  - `type DataTableColumn<TData> = { id: string; header: string; kind: DataTableColumnKind; cell: (row: TData) => ReactNode; width?: number; priority?: number; primary?: true; sortField?: string; className?: string }` (exactly one column has `primary`; `priority` is required on non-primary columns, lower is kept longer)
  - `columnWidth(column: DataTableColumn<unknown>): number | undefined` (undefined for the primary column)
  - `columnThresholds(columns: readonly DataTableColumn<unknown>[], primaryMinWidth: number): Record<string, number>`
  - `fitStyles(scope: string, thresholds: Record<string, number>, cardBreakpoint?: number): string` (`cardBreakpoint` defaults to 26)

- [ ] **Step 1: Write the failing tests** in `columns.test.ts`:
  - `columnThresholds` with primary min 12.5 and columns updated (date, priority 0), open (action, priority 0), owner (person, priority 1), created (date, priority 2), type (text, priority 3) returns `{ updated: 23, open: 26, owner: 36, created: 46.5, type: 55.5 }`.
  - `fitStyles("t1", { open: 26, owner: 36 })` contains `@container (26rem <= width < 36rem)` and `[data-table-scope="t1"] [data-column="owner"]` with `display: none`, and contains no rule for `open`.
  - `fitStyles` replaces characters outside `[A-Za-z0-9_-]` in the scope with `-`.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table/columns.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `columns.ts`. `columnThresholds` walks non-primary columns sorted by `priority` (stable for ties) with a running total starting at `primaryMinWidth`, adding each `columnWidth` and recording the total. `fitStyles` emits one `@container (<card>rem <= width < <threshold>rem) { <scope> [data-column="<id>"] { display: none } }` per threshold above the card breakpoint; the selector matches both `col` and cells.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Install** `npm i -E @tanstack/react-table@9.3.1`, then `npm run typecheck && npm run knip`. Expected: exit 0 (knip may flag the unused dependency until Task 2; if so, fold the install into Task 2's commit).
- [ ] **Step 6: Commit** "Add the shared data table column model".

### Task 2: DataTable component

**Files:**

- Create: `src/components/crucible/data-table/data-table.tsx`
- Test: `src/components/crucible/data-table/data-table.test.tsx`

**Interfaces:**

- Consumes: Task 1's types and functions.
- Produces: `DataTable<TData>(props: { ariaLabel: string; columns: readonly DataTableColumn<TData>[]; data: readonly TData[]; getRowId: (row: TData) => string; hiddenColumns?: readonly string[]; primaryMinWidth: number; rowClassName?: (row: TData) => string | undefined; before?: ReactNode; className?: string; sort?: { active?: string; direction: SortDirection; onChange: (field: string, direction: SortDirection) => void } }): JSX.Element`

- [ ] **Step 1: Write the failing tests** in `data-table.test.tsx` (jsdom project):
  - Renders headers in column order, omits columns in `hiddenColumns` from `thead`, `colgroup` and every row.
  - Every cell has `data-column` set to its id and `data-label` set to its header; the primary column's `col` has no width and others have `width: <n>rem`.
  - With `hiddenColumns: ["owner"]`, the rendered style has no `owner` rule and the thresholds of later columns are computed without the owner width (assert `created` threshold `36.5` for the Task 1 columns).
  - A column with `sortField` renders `SortableTableHead`; clicking it calls `sort.onChange` with that field.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table/data-table.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** `DataTable`: `useTable({ features: tableFeatures({ columnVisibilityFeature, columnOrderingFeature, rowSortingFeature }), columns, data, getRowId, manualSorting: true, state: { columnVisibility } })`, mapping each `DataTableColumn` to a column def with `meta` holding the original. Render `Table` with `className={cn("data-table table-fixed", className)}`, `data-table-scope` from `useId()`, `before` set to the caller's `before` plus `<style>{fitStyles(...)}</style>`, a `colgroup`, a header row (`SortableTableHead` when `sortField`, `sr-only` header text for `action`), and rows through a `memo` row component that wraps each `cell(row)` in `TableCell` with `kind` (`name` maps to the default text kind), `data-column`, `data-label` and the column's `className`.
- [ ] **Step 4: Run** the same command and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** "Add the shared DataTable component".

### Task 3: Move the Data and Samples collections onto DataTable

**Files:**

- Modify: `src/components/crucible/resource-collection-table.tsx` (column definitions per kind, render `DataTable`; public props unchanged)
- Modify: `src/components/crucible/resource-collection-cells.tsx`, `src/components/crucible/resource-collection-name-cell.tsx` (export the cell contents; the `TableCell` wrappers move into `DataTable`; keep wrappers only where other tables still use them)
- Modify: `src/components/crucible/collection-state.tsx` (the `resources` pending presentation derives its headers and widths from the same column definitions)
- Modify: `src/styles.css` (card-mode selectors use `.data-table` instead of `.resource-collection-table`; delete the `.resource-collection-table` per-column container rules and `min-width`; `.data-table { min-width: var(--container-table) }`)
- Test: `tests/e2e/responsive-layout.spec.ts`

**Interfaces:**

- Consumes: `DataTable`, `DataTableColumn`.
- Produces: `resourceCollectionColumns(kind: "dataset" | "sample", options: { subtypeLabel: string; showSubtypeColumn: boolean; subtypeVisibility: "always" | "compact"; fromProject?: string }): DataTableColumn<WorkspaceDataset | WorkspaceSample>[]`, used by phase 2.

Column definitions (ids are stable and become saved-layout keys in phase 2): `name` (primary, sort `name`), `type` (text, priority 4), `project` (text, width 16, priority 2), `owner` (person, priority 1), `created` (date, priority 3, sort `created`), `updated` (date, priority 0, sort `updated`), `open` (action, priority 0). Primary minimum width 12.5. `hiddenColumns` gets `project` when `showProjectColumn` is false or grouped by project, `owner` when grouped by owner, and `type` when `showSubtypeColumn` is false.

- [ ] **Step 1: Write the failing e2e test** "drops Data columns by priority as the window narrows and stacks them below the card width" in `responsive-layout.spec.ts`: on `/hub/data` at a 1440px viewport all of Name, Project, Owner, Created, Updated headers are visible; narrowing the content until Owner hides leaves Name and Updated visible; at a width where the table container is below 26rem the header row is hidden and a row shows "Owner:" and "Updated:" labels. Also assert the server HTML of `/hub/data` contains `data-table-scope` and a `@container` rule.
- [ ] **Step 2: Build and run** `npm run build && npx playwright test responsive-layout -g "drops Data columns"`. Expected: FAIL (no `data-table-scope`).
- [ ] **Step 3: Implement** the conversion and CSS changes listed under Files.
- [ ] **Step 4: Build and run** the same command, then the full `npx playwright test`. Expected: PASS, no `pageerror`.
- [ ] **Step 5: Visual check** on a production build (port 4318, fixture data): screenshots of Data, a project's data and an instrument's datasets at 1440, 1024 and 400px, compared with main; long names truncate, columns line up between grouped sections.
- [ ] **Step 6: Commit** "Move the Data and Samples tables onto the shared DataTable".

### Task 4: Docs and changelog

**Files:**

- Modify: `docs/design-system-reference.md` ("Tables and collections": tables render through `DataTable` on TanStack Table, headless, with semantic markup; column definitions and kinds)
- Modify: `docs/architecture.md` (line 38: collections use `DataTable` with TanStack Table and API-owned pagination, no virtualization)
- Modify: `CHANGELOG.md` (Unreleased: "Data and Samples tables give each column a set width by type, and drop columns in a fixed order as space narrows.")

- [ ] **Step 1: Edit** the three files.
- [ ] **Step 2: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 3: Commit** "Document the shared DataTable".
