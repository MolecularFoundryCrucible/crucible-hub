# Shared Data Table Phase 2c Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drag headers to reorder Data and Samples columns, pin the Open column while the table scrolls sideways, animate column changes, and keep the header row over empty results.

**Architecture:** All behavior lives in the shared `DataTable` (`src/components/crucible/data-table/`) and its CSS in `src/styles.css`; consumers only pass layouts and the empty content. Reordering uses pointer events on header cells, like the resize handle, and saves through the existing `onLayoutChange`. Motion uses the existing `withViewTransition` helper (`src/lib/view-transitions.ts`).

**Tech Stack:** React 19, TanStack Table 9, Tailwind 4, Vitest (jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-shared-data-table-design.md` (decisions Reordering, Layout motion, Empty results, Overflow).

## Global Constraints

- The primary column is always first and the action column always last, in rendering, in the column menu and in saved layouts read back (`resolveLayout`); neither is draggable or a position others can move past.
- Reordering moves columns by id in the full layout (hidden and omitted columns included), never by visible index.
- One save per drop; no save when the order is unchanged, on Escape, or when the pointer is released outside the header row's horizontal range without a target.
- A plain click on a sortable header still sorts; a click that ends a drag does not.
- No computed style objects in JSX (`design:check`); per-drag styles are set on DOM elements, layout CSS goes through the scoped `<style>`.
- Header row hover and selected backgrounds apply to body rows only (`tbody`).
- Drag and resize are off for `pointerType === "touch"` and under `(hover: none)`; the card layout below `CARD_BREAKPOINT` has no header interactions.
- Motion uses `--motion-standard` and `--motion-ease-standard` (decision 0036); nothing animates on load or under reduced motion.

## Review Focus

- Dragging a header on a table whose saved layout has hidden columns between visible ones: the column lands next to the visible target, not offset by hidden ones (Task 1 test).
- Pointer down on a resize handle starts a resize, never a reorder (Task 1 test).
- A saved layout from phase 2 with Name not first: Name renders first (Task 1 test).
- Scrolled sideways with the preview open: pinned Name and Open stay opaque above scrolled cells and resize handles; nothing escapes the table during a transition (Tasks 2 and 3 browser checks).
- A filter that empties the list keeps the header, sort and Columns button (Task 4 test).

---

### Task 1: Drag headers to reorder

**Files:**

- Modify: `src/components/crucible/data-table/layout.ts`, `data-table.tsx`, `column-menu.tsx`, `src/styles.css`
- Test: `src/components/crucible/data-table/layout.test.ts`, `data-table.test.tsx`, `column-menu.test.tsx` (existing files)

**Interfaces:**

- Produces: `moveColumn<T extends { id: string }>(layout: readonly T[], id: string, targetId: string, side: "before" | "after"): T[]` in `layout.ts`, which also keeps the primary column first and the action column last; `data-drop="before" | "after"` on the target header and `data-column-dragging` on the dragged header while a drag runs.

- [ ] **Step 1: Write failing tests**
  - `layout.test.ts`: `moveColumn` moves by id with hidden columns between (layout `[name, type(hidden), project, owner, open]`, move `owner` before `project` gives `[name, type, owner, project, open]`); moving anything before `name` or after `open` clamps to just after Name or just before Open; `resolveLayout` with a saved order `[project, name, ...]` returns Name first and Open last.
  - `data-table.test.tsx`: pointer down on the Owner header, move 40px left past Project's midpoint, release: `onLayoutChange` called once and its updater puts Owner before Project; the same gesture under 4px calls nothing and the sort button click still fires `sort.onChange`; after a real drag the click is swallowed (`sort.onChange` not called); Escape mid-drag calls nothing; pointer down on a `.window-splitter` inside a header never calls the reorder path; the Name and Open headers do not start a drag; `pointerType: "touch"` does not start a drag.
  - `column-menu.test.tsx`: Name has no Move buttons; the first column after Name has Move up disabled; the last before Open has Move down disabled.
- [ ] **Step 2: Run them and see them fail** - `npx vitest run src/components/crucible/data-table`.
- [ ] **Step 3: Implement.** `resolveLayout` pins primary first and action last after ordering. The column menu moves through `moveColumn`. In `HeaderCell`, a pointer-down handler (left button, not touch, not inside `.window-splitter` or the column menu, column neither primary nor action, `onLayoutChange` present) captures the pointer; past 4px horizontal movement it sets `data-column-dragging`, translates the header with `style.transform` to follow the pointer, and marks the nearest valid gap with `data-drop` on the header it falls next to (by header midpoints of visible columns). Release with a target calls `onLayoutChange(current => moveColumn(current, id, targetId, side))` unless the order would not change; Escape or lost capture clears everything. Swallow the click that follows a drag in the capture phase. CSS: the dragged header is raised (`--layer-raised` above siblings, `opacity` slightly reduced, `cursor: grabbing`), a 2px `--color-ring` line on the `data-drop` edge, `cursor: grab` is not used at rest (headers keep the pointer cursor of the sort button).
- [ ] **Step 4: Run the tests, then `npm run validate`.** Check in a production build at 1440px that dragging Owner before Project feels clean: the header follows the pointer, the marker is visible, the drop saves once (one POST to `/hub/_serverFn/`).
- [ ] **Step 5: Commit** - `Drag table headers to reorder columns`.

### Task 2: Pin the Open column

**Files:**

- Modify: `src/components/crucible/data-table/data-table.tsx`, `src/styles.css`
- Test: `data-table.test.tsx`

**Interfaces:**

- Produces: `data-action` on the action column's header and body cells (like `data-primary`).

- [ ] **Step 1: Failing test** - action header and cells carry `data-action`; other cells do not.
- [ ] **Step 2: Implement.** Next to the sticky primary rules in `src/styles.css` (inside the same `@container (width >= --theme(--container-table))` block, customized tables only): `[data-action]` is `position: sticky; inset-inline-end: 0; z-index: var(--layer-sticky)` with `background-color: var(--card)` and the same `tbody`-scoped hover and selected backgrounds as `[data-primary]`. Edges: make the table container a scroll-state container where supported (`@supports (container-type: scroll-state)`, keeping its inline-size container) and, under `@container scroll-state(scrollable: inline-start)`, draw a 1px `--color-border` edge on the primary cells' inline-end side; under `scrollable: inline-end`, the same on the action cells' inline-start side. Use `box-shadow` insets so widths do not change. Read how `Table` in `src/components/ui/table.tsx` builds its container before deciding where the container type goes; other tables must not change.
- [ ] **Step 3: Browser check** (production build, 1440px, preview open, a customized layout wider than the table): the Columns button stays visible while scrolled; Name and Open are opaque above scrolled cells, dividers and handles, in light and dark; hover and selected rows match across pinned cells; the header row does not change colour on hover; edges show only while content is under them (Chrome).
- [ ] **Step 4: `npm run validate`, commit** - `Pin the Open column while the table scrolls sideways`.

### Task 3: Animate column changes

**Files:**

- Modify: `src/lib/view-transitions.ts`, `src/components/crucible/data-table/data-table.tsx`, `markup.tsx` (if the scoped CSS lives there), `src/styles.css`
- Test: `src/lib/view-transitions.test.ts` (create if absent), `data-table.test.tsx`

**Interfaces:**

- Produces: `withViewTransition(scope, update, options?: { committed?: () => Promise<void>; animate?: () => boolean })`; existing callers unchanged.

- [ ] **Step 1: Failing tests**
  - `view-transitions.test.ts` (mock `document.startViewTransition` and `matchMedia`): with `committed`, the transition callback awaits it after running `update`; when `animate()` returns false before or after the update, `skipTransition()` is called; reduced motion runs `update` without a transition.
  - `data-table.test.tsx`: toggling a column in the menu and a header drop go through `startViewTransition` when present; a resize save does not.
- [ ] **Step 2: Implement.** The layout comes from the query cache, which notifies React asynchronously, so `flushSync(update)` alone does not put the new columns in the DOM before the snapshot: `DataTable` keeps a pending resolver that a `useLayoutEffect` on `layout` resolves, with a 500ms fallback, and passes it as `committed`. Wrap the menu's `onChange` and the drop's save, not the resize save. `animate` returns whether the table fits its container (`scrollWidth <= clientWidth` of the table container) so overflowing tables never escape their box mid-transition. CSS, only while the table container has `data-view-transition`: each header gets `view-transition-name: <scope>-<column id>` and `view-transition-class: data-table-column`, the table container gets `<scope>-table`; generate the per-column names in the scoped `<style>`. `::view-transition-group(.data-table-column)` uses `--motion-standard` and `--motion-ease-standard`. Pass the table container as `scope`.
- [ ] **Step 3: Browser check** (production build, Chrome): turning a column on and off and dropping a header animate smoothly; resizing does not; with the table scrolled sideways nothing animates; with reduced motion emulated nothing animates.
- [ ] **Step 4: `npm run validate`, commit** - `Animate showing, hiding and reordering table columns`.

### Task 4: Keep the header over empty results

**Files:**

- Modify: `src/components/crucible/data-table/data-table.tsx`, `src/components/crucible/resource-collection-table.tsx`, `src/features/data/data-page.tsx`, `src/features/project-data/project-data-collection.tsx`
- Test: `data-table.test.tsx`, the existing data page or project data tests that assert the empty message

**Interfaces:**

- Produces: `empty?: ReactNode` on `DataTable` and `ResourceCollectionTable`; rendered as one body row whose single cell spans every visible column when `data` is empty.

- [ ] **Step 1: Failing tests** - `DataTable` with no rows and `empty` renders the header row and a body cell with `colSpan` equal to the visible column count containing the empty content; on the Data page with filters matching nothing, the column headers and "No samples match these filters" both render.
- [ ] **Step 2: Implement.** The two pages render the table with their existing empty title, description and Include public data button as `empty`, inside the table card, both for "match these filters" and "are available"; keep `PendingRegion` pending behavior. Use the `Empty` parts without their own border inside the cell. Grouped views are unchanged.
- [ ] **Step 3: `npm run validate`, commit** - `Keep the table header over empty results`.

### Task 5: End-to-end checks and docs

**Files:**

- Modify: `tests/e2e/table-layout.spec.ts`, `docs/architecture.md`, `docs/design-system-reference.md`, `CHANGELOG.md`

- [ ] **Step 1: e2e** (keep serial mode and the `afterEach` reset):
  - dragging the Owner header before Project at 1440 reorders the headers and saves once;
  - after widening a column past the table, the Choose columns button is inside the viewport and in the table container's visible box;
  - filtering Data to nothing keeps the column headers and the empty message.
    Run `npx playwright test tests/e2e/table-layout.spec.ts --repeat-each=3`; if view transitions make a test flaky, wait for `[data-view-transition]` to clear rather than disabling motion.
- [ ] **Step 2: Docs** - the design-system reference Tables paragraph gains header drag, the pinned Open column, layout motion and the empty header; architecture describes the same in one or two sentences; one CHANGELOG line under Unreleased.
- [ ] **Step 3: `npm run validate` and `npm run build && npx playwright test`, commit** - `Test and document header reordering and the pinned Open column`.
