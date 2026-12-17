# Shared data table, phase 2b (explorer-style resizing), implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Data and Samples resizing and column fitting behave like a file explorer: trailing-edge handles that move only the dragged column, fixed widths after the first resize, and no auto-hidden columns once a person has customized the layout.

**Architecture:** Builds on phase 2 (branch `shared-data-table-phase-2`, PR #113). A layout is customized when a saved entry exists. Defaults keep the phase 1 priority container queries and a filling primary column. Customized layouts render no fit rules: the table gets a `min-width` equal to the sum of its column widths, the container scrolls horizontally and the primary column is `position: sticky` at the inline start. Resize handles move to every resizable column's trailing edge (`WindowSplitter` `side="start"`); the first drag writes the rendered width of every visible column, including the primary one, to the table so nothing else moves; the action column then takes leftover space.

**Tech Stack:** React 19, TanStack Start and Query, TanStack Table 9.3.1, Vitest (jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-shared-data-table-design.md` (amended Widths, Resizing, Fitting the window and Overflow decisions).

## Global Constraints

- Customized means `preferences.hub.tables[tableId]` exists; `savedLayout` returning `null` (Reset columns or a layout equal to the defaults) means defaults.
- Defaults: unchanged phase 2 behavior for fitting (priority container queries, primary column fills, `--container-table` card layout).
- Customized: no column is hidden for space at any width above the card breakpoint; the table scrolls horizontally inside its existing `overflow-x-auto` container; the primary column header and cells are sticky at the inline start with an opaque background matching the row (including hover and selected states) and stay above scrolled cells.
- The primary column becomes resizable (trailing-edge handle, minimum `primaryMinWidth`); the action column is never resizable and takes leftover space (`width: auto`) once widths are fixed.
- Handles sit on the trailing edge of every resizable column, `side="start"`; dragging changes only that column; `maxPx` is `MAX_COLUMN_WIDTH` (60rem); no clamp against other columns.
- The first drag or key press on any handle, when the primary column has no width, writes every visible column's rendered width (rem, rounded down to 0.01) to the table's inline `--col-<id>` variables before the drag moves, and the save on release includes those widths, so the primary column stops filling.
- Saves stay one per drag release or key sequence; window resizes never save; widths remain rem in the scoped `<style>` (no computed inline style objects in JSX, `design:check`).
- Skeletons stay TanStack-free and render the same customized or default layout as the table.
- `npm run validate` and `npx playwright test` pass after every task; the first-load budget holds.
- No code comments unless the why is non-obvious; no em dashes in code, docs or commits.

## Review Focus

1. A customized layout must never hide a column for space at any viewport above the card breakpoint (the bug the user hit: turning on Instrument at 1920px with the preview open showed nothing). Test in Task 2 (e2e).
2. While dragging a column's trailing edge, that edge must follow the pointer and columns before it must not move, including on a never-customized table where the primary column was filling. Test in Task 2 (e2e: the dragged header's left edge and the primary header's width are unchanged after the drag; its width grew by the drag distance within 2px).
3. The pinned primary column must stay readable while scrolling: opaque background, above other cells, aligned header and body. Visual check in Task 2.
4. Server render and hydration must still match for both default and customized layouts. Covered by the existing server-HTML e2e plus Task 1 unit tests of the generated CSS.
5. Reset columns must return to filling and priority dropping. Test in Task 1 (unit) and Task 2 (e2e).

---

### Task 1: Explorer-style DataTable

**Files:**

- Modify: `src/components/crucible/data-table/data-table.tsx`, `markup.tsx`, `columns.ts`, `layout.ts` (if the opt-in ranking becomes dead code, remove it with its test), `src/components/crucible/collection-state.tsx`, `src/styles.css`
- Test: `src/components/crucible/data-table/data-table.test.tsx`, `columns.test.ts`, `layout.test.ts`

**Interfaces:**

- Consumes: phase 2 `useTableLayout` (add `customized: boolean` to its result, true when a saved entry exists), `ResolvedColumn`, `tableWidthCss`, `DataTableColgroup`, `WindowSplitter`.
- Produces: `DataTable` prop `customized?: boolean`; `tableWidthCss(scope, columns, { customized })` emitting `--col-<id>` for every visible column that has a width (the primary one only when it has a saved width) and, when customized, `min-width: calc(<sum of widths, primary width or primaryMinWidth> + <action width>)` on the table; the primary `<col>` uses `var(--col-<id>, auto)` and the action `<col>` uses `auto` when the primary column has a width.

- [ ] **Step 1: Write the failing tests:** customized layout renders no `@container` hide rules and a table `min-width` rule; default layout keeps the fit rules; every resizable column including the primary one has a separator labelled "Resize <header> column" and the action column has none; a key press on the Owner separator when the primary column has no width calls `onLayoutChange` once on keyup with a layout where the primary column and Owner both have widths (stub `getBoundingClientRect` for the header cells); the skeleton renders the same rules for a customized layout.
- [ ] **Step 2: Run** `npx vitest run src/components/crucible/data-table src/components/crucible/collection-state` (or the skeleton's test file). Expected: FAIL.
- [ ] **Step 3: Implement** per the Global Constraints: trailing-edge handles with `side="start"`, `maxPx` 60rem, freeze-on-first-move writing every visible column's rendered width to the table's inline variables, saving those widths with the dragged one; customized tables get no fit rules, the `min-width` rule and a sticky primary column (CSS in `src/styles.css` scoped to `.data-table[data-customized]` or equivalent, opaque background tokens, `z-index` from the layer tokens); defaults unchanged. Hide handles under `(hover: none)` and below the card breakpoint as before.
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Resize DataTable columns from their trailing edge and stop hiding chosen columns".

### Task 2: End-to-end checks and docs

**Files:**

- Modify: `tests/e2e/table-layout.spec.ts`, `docs/architecture.md`, `docs/design-system-reference.md`, `CHANGELOG.md`

- [ ] **Step 1: Update the e2e tests** (same serial file and reset in `afterEach`):
  - Dragging the Project separator 80px to the right on a default table sends exactly one save; afterwards the Name header width and the Project header's left edge are unchanged within 2px and the Project header is 80px wider within 2px.
  - After a further 2000px drag the table container scrolls horizontally (`scrollWidth > clientWidth`), every previously visible header is still present, and the Name header stays at the container's inline start after scrolling the container to its end.
  - At 1920x900 with the preview pane open, turning on Instrument in the column menu shows an Instrument header that is visible (scroll it into view) and no default column disappears.
  - Reset columns returns to the default: no horizontal scroll at 1440 and the phase 1 drop order applies at 46rem (Owner hidden, Project shown).
  - Keep the window-resize-saves-nothing and server-HTML tests.
- [ ] **Step 2: Run** `npm run build && npx playwright test`. Expected: all passed; the new assertions fail on the phase 2 build (check by running the file against a build of `46ff935` in a temporary worktree, then remove it).
- [ ] **Step 3: Docs:** update the table paragraphs in `docs/architecture.md` and `docs/design-system-reference.md` to the explorer model; rewrite the phase 2 CHANGELOG line to: "Data and Samples tables let you resize, show, hide and reorder columns, including new optional columns, and remember your layout across devices; a customized table keeps all your columns and scrolls sideways when they do not fit."
- [ ] **Step 4: Run** `npm run validate`. Expected: exit 0.
- [ ] **Step 5: Commit** "Test and document explorer-style table resizing".
