# Shared data table, phase 2, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Data and Samples tables, people can resize columns, show, hide and reorder them from a column menu, and those choices are saved in account preferences and rendered on the server.

**Architecture:** A TanStack-free layout module merges a table's column definitions with the saved entry `preferences.hub.tables[tableId]` into resolved columns (order, hidden, width, opt-in). `useTableLayout` reads and saves that entry through `useAccountPreferences`. `DataTable` feeds order and visibility to TanStack (`columnOrderingFeature`, `columnVisibilityFeature`) and renders from `table.getVisibleLeafColumns()`; widths are `--col-<id>` variables on the `<table>`, written by the existing `WindowSplitter` during a drag and saved once on release. Column fitting keeps the phase 1 container queries, now computed from the resolved layout.

**Tech Stack:** React 19, TanStack Start and Query, TanStack Table 9.3.1, Base UI (Popover, Checkbox), zod, Vitest (jsdom + Testing Library), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-shared-data-table-design.md` (phase 2 of its rollout). Builds on phase 1 (PR #111, branch `shared-data-table-design`); this branch is `shared-data-table-phase-2`.

## Global Constraints

- Saved shape: `preferences.hub.tables[tableId] = { columns: [{ id, hidden?, width? }] }` in display order; `hidden` and `width` are written only when they differ from the column's default; a layout equal to the defaults is saved as `null` (removes the entry). Table ids: `datasets`, `samples`.
- The API caps the `hub` namespace at 4 KiB (`MAX_NAMESPACE_BYTES` in crucible-api `app/models/preferences.py`); keep entries compact as above.
- Only deliberate actions save: a drag release, a resize key press, a double-click reset, a menu change or Reset columns. Window, sidebar and container resizes never save.
- Widths are rem. Minimum column width is a new token `--spacing-column-min: 4rem`; a saved width is clamped to `[4, 60]`; a drag is clamped so the primary column keeps `primaryMinWidth`.
- The primary column and the action column cannot be hidden or resized; the action column stays last.
- Columns the person turned on (`hidden: false` on a default-hidden column) drop for space before every default-visible column.
- Resize handles and the column menu apply only at or above the card breakpoint (`--container-table`, 26rem); handles are hidden under `(hover: none)`.
- Loading skeletons stay TanStack-free and render the saved layout; the first-load budget (460 kB gzip for `/hub/`) holds.
- Keep semantic `<table>` markup, `SortableTableHead`, URL-driven sorting and `useEnteringClassName` rows. Nothing animates on load.
- `npm run validate` and `npx playwright test` pass after every task (Tasks 1 and 2 may gate on vitest, typecheck and lint until their modules are wired in).
- No code comments unless the why is non-obvious; no em dashes in code, docs or commits.
- Phase 3 note: a saved entry lists every column id, which fits the 4 KiB `hub` cap for these two tables but not for about 20; phase 3 must shrink the shape or raise the cap with crucible-api.

## Review Focus

1. A saved layout must be in the server HTML (order, hidden columns, widths) with no hydration warning and no change after load. Test in Task 6 (server HTML) and Task 2 (the account preferences query is dehydrated).
2. Saved entries with unknown, duplicate or missing ids, or widths out of range, must be ignored or clamped without dropping valid columns or the rest of `hub`. Test in Task 1.
3. A page that omits a column (Project inside a project, the grouped-by column) must not show or offer it, and saving from that page must keep its saved place. Test in Task 1 and Task 4.
4. Dragging a column wider must never push visible columns out of the table. Test in Task 6 (no horizontal overflow after a long drag).
5. Several quick changes in a row (two checkbox toggles) must all be saved; `save` takes an updater applied to the latest cached layout. Test in Task 2.

---

### Task 1: Layout model and preference schema

**Files:**

- Modify: `src/components/crucible/data-table/columns.ts`, `src/data/crucible/preferences.ts`, `src/styles.css` (token)
- Create: `src/components/crucible/data-table/layout.ts`
- Test: `src/components/crucible/data-table/layout.test.ts`, `columns.test.ts`, `src/data/crucible/preferences.test.ts` (if present; else layout.test.ts)

**Interfaces:**

- Consumes: `DataTableColumnLayout`, `columnWidth`, `columnThresholds`, `fitStyles` from phase 1.
- Produces:
  - `DataTableColumnBase` gains `defaultHidden?: true`. Hideable and resizable are derived: neither for the primary column or kind `action`.
  - `type TableLayoutPreference = { columns: { id: string; hidden?: boolean; width?: number }[] }` (zod `tableLayoutPreferenceSchema` in `preferences.ts`), `hub.tables: Record<string, TableLayoutPreference>` in `accountPreferencesSchema` (an invalid table entry becomes undefined without failing `hub`), and `hub.tables: Record<string, TableLayoutPreference | null> | null` in the patch schema.
  - `type ResolvedColumn<C extends DataTableColumnLayout> = C & { hidden: boolean; width: number | undefined; optIn: boolean }`
  - `resolveLayout<C>(columns: readonly C[], saved: TableLayoutPreference | undefined): ResolvedColumn<C>[]`
  - `savedLayout(columns: readonly DataTableColumnLayout[], resolved: readonly ResolvedColumn<DataTableColumnLayout>[]): TableLayoutPreference | null`
  - `columnThresholds` ranks columns with `optIn: true` after all others, then by `priority`.

- [ ] **Step 1: Write the failing tests** in `layout.test.ts` with a definition of name (primary), type (text, p4), project (text, width 16, p1), size (numeric, p5, defaultHidden), open (action, p0):
  - No saved entry: definition order, size hidden, widths from `columnWidth`, no `optIn`.
  - Saved `[{id:"open"},{id:"project",width:20},{id:"name"},{id:"size",hidden:false},{id:"ghost"},{id:"project"}]`: order is project, name, type, size, open (`ghost` and the duplicate dropped, the unsaved type inserted after its definition predecessor name, open kept last); project width 20; size visible with `optIn: true`.
  - Saved width 2 resolves to 4, width 99 resolves to 60.
  - `savedLayout(def, resolveLayout(def, undefined))` is `null`; after hiding type it is `{ columns: [{id:"name"},{id:"type",hidden:true},{id:"project"},{id:"size"},{id:"open"}] }`.
  - `columnThresholds([{ ...size, priority: 0, optIn: true }, { ...type, optIn: false }], 12.5)` returns `{ type: 21.5, size: 27.5 }` (the opted-in column ranks after the default one despite its lower priority).
  - `accountPreferencesSchema.parse({ hub: { tables: { datasets: { columns: "bad" }, samples: { columns: [{ id: "name" }] } }, include_public_data: true } })` keeps `samples` and `include_public_data`, and `datasets` is undefined.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table`. Expected: FAIL.
- [ ] **Step 3: Implement** `layout.ts`, the schema additions (ids 1-64 chars, at most 32 columns, width a finite number) and `--spacing-column-min: 4rem` next to the other `--spacing-column-*` tokens. The action column always resolves last; the primary column cannot be hidden even if saved hidden.
- [ ] **Step 4: Run** the same command plus `npm run typecheck && npm run lint`. Expected: PASS, exit 0.
- [ ] **Step 5: Commit** "Add saved table layouts to the column model".

### Task 2: useTableLayout, shared markup and the skeleton

**Files:**

- Create: `src/components/crucible/data-table/use-table-layout.ts`, `src/components/crucible/data-table/markup.tsx`
- Modify: `data-table.tsx`, `src/components/crucible/collection-state.tsx`, `src/styles.css`
- Test: `src/components/crucible/data-table/use-table-layout.test.tsx`

**Interfaces:**

- Consumes: Task 1 `resolveLayout`, `savedLayout`, `TableLayoutPreference`; `useAccountPreferences`.
- Produces:
  - `useTableLayout<C extends DataTableColumnLayout>(tableId: string, columns: readonly C[]): { columns: ResolvedColumn<C>[]; save: (update: (current: ResolvedColumn<C>[]) => readonly ResolvedColumn<C>[] | null) => void }`. `save` resolves `current` from the account preferences in the query cache at call time (not from the render), so updates queued in the same tick compose. A `null` result or a layout equal to the defaults patches `{ hub: { tables: { [tableId]: null } } }`; otherwise `{ hub: { tables: { [tableId]: savedLayout(...) } } }`.
  - `markup.tsx` (no TanStack import): `tableWidthStyle(columns): CSSProperties` returning `--col-<id>` in rem for every visible non-primary column, and `DataTableColgroup({ columns })` rendering `<col data-column style={{"--data-table-column-width": "var(--col-<id>)"}}>`.

- [ ] **Step 1: Write the failing tests:** with a QueryClient seeded with an account preferences document, `useTableLayout("datasets", def)` returns the saved order; two `save` updaters in the same act (hide type, then hide project) leave both hidden in the cached document; `save(() => null)` sends `tables.datasets: null`. Mock `updateAccountPreferences` the way `src/hooks/public-data.test.tsx` does.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table`. Expected: FAIL.
- [ ] **Step 3: Implement** the hook and `markup.tsx`; move `DataTable` and `ResourceCollectionPendingTable` onto `DataTableColgroup` and `tableWidthStyle` (the table carries the variables), and make the skeleton take resolved columns from `useTableLayout`. Confirm the account preferences query key falls under a dehydrated family in `src/data/query-client.ts` (`account`), so the server and the browser resolve the same layout.
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Resolve table layouts from account preferences".

### Task 3: DataTable layout and resizing

**Files:**

- Modify: `src/components/crucible/data-table/data-table.tsx`, `src/styles.css`
- Test: `src/components/crucible/data-table/data-table.test.tsx`

**Interfaces:**

- Consumes: Task 2 `ResolvedColumn`, `DataTableColgroup`, `tableWidthStyle`; `WindowSplitter` (`src/components/crucible/window-splitter.tsx`).
- Produces: `DataTable` props replace `columns` with `layout: readonly ResolvedColumn<DataTableColumn<TData>>[]` and add `onLayoutChange?: (update: (current: readonly ResolvedColumn<DataTableColumn<TData>>[]) => readonly ResolvedColumn<DataTableColumn<TData>>[] | null) => void` (the `useTableLayout` `save` shape; `null` resets all); `hiddenColumns` stays for page-omitted columns. `WindowSplitter` gains optional `onKeyUp` and `onBlur` props passed to its element.

- [ ] **Step 1: Write the failing tests:** with `onLayoutChange`, every resizable visible column has a `role="separator"` labelled "Resize <header> column"; double-clicking it calls `onLayoutChange` once with that column's width back to its default; rendering again with only a width changed does not re-render rows (extend the phase 1 render-count test); without `onLayoutChange` there are no separators.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table/data-table.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Register `columnOrderingFeature` and `columnVisibilityFeature`; state `columnOrder` from the layout and `columnVisibility` from resolved `hidden` plus `hiddenColumns`; render headers, colgroup and cells from `table.getVisibleLeafColumns()`. Rows memoize on the visible column ids and renderers, not widths. Each separator sits on the edge of its header cell that faces the primary column, so the dragged edge follows the pointer while the primary column absorbs the change: the inline-start edge with `side="end"` for columns after the primary, the inline-end edge with `side="start"` for columns before it. `WindowSplitter` with `target` the `<table>`, `variable` `--col-<id>`, `pane` the header cell, `minToken` `--spacing-column-min`, `maxPx` = the cell's width plus the primary cell's width minus `primaryMinWidth` in px, and `onResize` writing the width to the table's variable at once. A pointer drag or double-click saves on release; a key sequence saves once, on the separator's keyup or blur (undefined restores the default). Fit styles come from the resolved visible columns. Hide `.data-table .window-splitter` under `(hover: none)` and below the card breakpoint.
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Resize DataTable columns".

### Task 4: Column menu

**Files:**

- Create: `src/components/crucible/data-table/column-menu.tsx`
- Modify: `data-table.tsx`
- Test: `src/components/crucible/data-table/column-menu.test.tsx`

**Interfaces:**

- Consumes: Task 3 `layout`, `onLayoutChange`, `hiddenColumns`.
- Produces: `DataTableColumnMenu<TData>({ layout, omitted, onChange, open, onOpenChange })`, rendered by `DataTable` in the action column's header cell (keeping its screen-reader "Open" label) when `onLayoutChange` is set.

- [ ] **Step 1: Write the failing tests:** the "Choose columns" button opens a popover listing every non-action column except omitted ones, in layout order, each with a checkbox (disabled for the primary column) and Move up and Move down buttons (disabled at the ends); unchecking Type calls `onChange` with type hidden; Move down on Project swaps it with the next listed column and keeps an omitted column at its saved index; Reset columns calls `onChange(null)`; right-clicking a header cell opens the popover and prevents the browser menu; all of it works by keyboard (Tab, Space, Enter, Escape).
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table/column-menu.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** with `Popover`, `Checkbox` and `IconButton` from `src/components/ui`; a columns icon from the icon set already used in the Hub. The popover is controlled so the header `onContextMenu` can open it anchored to the button.
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Add the DataTable column menu".

### Task 5: Data and Samples layouts with optional columns

**Files:**

- Modify: `src/components/crucible/data-table/resource-collection-columns.ts`, `src/components/crucible/resource-collection-table.tsx`, `src/components/crucible/collection-state.tsx`
- Test: `src/components/crucible/resource-collection-table.test.tsx` (create if missing)

**Interfaces:**

- Consumes: Tasks 1-4.
- Produces: `resourceCollectionLayout(kind: "dataset" | "sample")` returning the phase 1 columns plus default-hidden optional columns, inserted before `open`: datasets get size (numeric, p5, `formatBytes`), instrument (text, p6, `instrument?.instrument_name`), data format (text, p7), session (text, p8), measured (date, p9, `timestamp`), public (status, p10, "Public" or "-"), MFID (text, width 12, p11, `unique_id`); samples get measured, public and MFID. Table ids `datasets` and `samples`.

- [ ] **Step 1: Write the failing tests:** a dataset table with a seeded saved layout turning on Size shows a Size header with a formatted size; a sample table offers Measured, Public and MFID but not Size in the column menu; with `showProjectColumn={false}` the menu does not list Project; on an instrument's datasets the menu does not list Instrument.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/resource-collection-table.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** `ResourceCollectionTable` calls `useTableLayout`, passes `layout`, `onLayoutChange={save}` and the page-omitted columns as `hiddenColumns` (add an `omitInstrumentColumn` prop set by `instrument-dataset-collection.tsx`); the compact-subtype style uses the type threshold from the resolved visible columns. The skeleton uses the same `resourceCollectionLayout(kind)` and `useTableLayout`.
- [ ] **Step 4: Run** `npm run validate && npx playwright test`. Expected: exit 0, all passed.
- [ ] **Step 5: Commit** "Let people choose and resize Data and Samples columns".

### Task 6: End-to-end checks and docs

**Files:**

- Modify: `tests/e2e/responsive-layout.spec.ts` (or a new `tests/e2e/table-layout.spec.ts`), `docs/architecture.md`, `docs/design-system-reference.md`, `CHANGELOG.md`

- [ ] **Step 1: Write the e2e tests.** Fixture preferences live in one in-process map keyed by the scenario's account id and Playwright runs `fullyParallel`, so put these tests in one file with `test.describe.configure({ mode: "serial" })`, on a fixture scenario whose account no other spec saves preferences for (see `src/data/crucible/fixture-scenarios.ts`), and restore the default layout in `afterEach`:
  - Dragging the Owner separator 80px toward the primary column sends exactly one account preferences request, after release; the table then has no horizontal overflow, even after a further 2000px drag.
  - Changing the viewport from 1440 to 900 and back sends no preferences request.
  - After turning on Size and hiding Owner in the column menu by keyboard, a fresh request for `/hub/data?kind=datasets` returns server HTML with a Size header and no Owner header, and the page logs no `pageerror`.
- [ ] **Step 2: Run** `npm run build && npx playwright test`. Expected: all passed (the new tests fail when run against the phase 1 build).
- [ ] **Step 3: Docs:** `docs/architecture.md` describes saved table layouts (`hub.tables`, resolved on the server); `docs/design-system-reference.md` mentions the resize handles and column menu; CHANGELOG Unreleased gets one line: "Data and Samples tables let you resize, show, hide and reorder columns, including new optional columns, and remember your layout across devices."
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Test and document saved table layouts".
