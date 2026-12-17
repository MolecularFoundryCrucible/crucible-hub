# Shared data table with saved column layouts

## Intent

Every table in the Hub is built from one shared table definition. People can choose which columns a table shows, put them in the order they want and adjust their widths, the way a file explorer works, and those choices follow them across devices. Everyone who changes nothing gets clean, balanced defaults. The trigger was the Ingestion table, where the name column takes all spare width and the other columns are packed against the right edge, with different positions in the two Ingestion tables.

## Goals

- One shared table definition for every Hub table; a table that turns out not to fit moves back to a simpler table model.
- Column visibility, order and width, saved per person and per table in account preferences, synced across devices.
- Better defaults for everyone: widths set by column type, a single flexible name column, and related tables (Ingestion and its request history) sharing one column layout.
- No noticeable performance cost: resizing does not re-render rows, and first-load size stays within the existing budget test.
- Saved layouts adapt to the window: only deliberate actions are saved, never window resizes.

## Non-goals

- Client-side sorting, filtering or pagination; these stay server-side and in the address as today.
- Virtual scrolling; tables are paged and short.
- Shared or per-view layouts (layouts are personal).
- New API endpoints; preferences already store arbitrary Hub keys.

## Anti-goals

- Tables that are slower to load or to resize than today.
- Layout jumps on page load because saved layouts arrive late.
- Preferences written by window resizes or by columns dropping for space.
- Losing semantic `<table>` markup, keyboard access or screen reader behavior.
- Phones getting a worse table than today.

## Constraints

- Stack: TanStack Start, Router and Query, React 19, Base UI, shadcn base-nova, Tailwind 4. Tables render with `src/components/ui/table.tsx`.
- Account preferences are one document from the API (`src/data/crucible/preferences.ts`, `accountPreferencesSchema`), cached for 5 minutes, saved with an ETag. Since PR #110 the `_app` loader fetches them with the page, so the server can render saved layouts.
- Design checks (`npm run design:check`) reject raw lengths and undefined CSS variables; widths use theme tokens (`--spacing-column-*`) or rem values.
- Motion follows decision 0036 (tokens, nothing animates on load).
- First-load budget in `tests/e2e/first-paint.spec.ts`: 460 kB gzip for `/hub/`.

## Approaches

- **A. TanStack Table behind our own `DataTable` component (chosen).** TanStack Table (v9) manages column visibility, order and sizing state; we keep rendering our own `Table` primitives. Established, same family as Router and Query, headless so markup and styles stay ours, and its documented resizing pattern (widths as CSS variables, memoized rows) matches the performance goal. Costs a new dependency and converting about 20 tables.
- **B. Our own column layer.** Same column definitions without the dependency, but hand-rolls state handling TanStack provides and tests.
- **C. A full data grid (AG Grid, MUI X).** Everything built in, but its own markup and styles fight the design system, it is much heavier, and virtualization is not needed.

The user chose A.

## Decisions

Decided with the user:

- One shared definition for all tables; incompatible tables fall back to a simpler model.
- Layouts (visibility, order, widths) live in account preferences and sync across devices; no cookies for layouts.
- Only deliberate actions are saved; the rendered layout adapts to the window without saving.
- Preferences load with the page (done in PR #110) instead of behind a loading screen.

My calls, for review:

- **Column definition.** Each table declares a stable `tableId` and a list of columns: `id`, header label, `kind` (`name`, `text`, `person`, `date`, `status`, `numeric`, `action`), cell renderer, default visibility, default width (a `--spacing-column-*` token by kind, overridable), minimum width, drop priority, and whether it can be hidden, resized or sorted. Exactly one column is the flexible primary column (usually the name); it takes the remaining width and cannot be hidden.
- **Widths.** `table-layout: fixed` with a `<colgroup>`; each column's width is a `--col-<id>` variable in rem, set in the table's scoped style. Until the person resizes a column, the primary column has no width and fills the spare space; from the first resize on, every column has a fixed width and the action column at the end takes any leftover space, as the blank area after the last column does in file explorers. Dragging updates the variable only; rows are memoized and do not re-render.
- **Resizing.** A handle on every resizable header's trailing edge, including the primary column's, with the standard column-resize cursor, as in file explorers, spreadsheets and data grids: dragging changes only that column, its trailing edge follows the pointer and the columns after it move. Arrow keys when focused (`role="separator"`); double-click resets that column to its default. The first drag fixes every visible column at its current width, so the primary column stops filling. The first drag keeps what is on screen, so columns the fit rules had hidden at that moment are saved as hidden and stay in the column menu, unchecked. Saved once when the drag or key sequence ends. Disabled on touch-only and compact windows.
- **Column menu.** A Columns button in the last header cell (the action column, or an added narrow cell) opens a menu with a row per column: a drag handle (also moved with the up and down arrow keys), a checkbox to show or hide it, and the label, then Reset columns. Right-clicking a header opens the same menu, as in file explorers.
- **Reordering.** Headers can be dragged to reorder columns, as in file explorers and data grids: the drag starts after the pointer moves a few pixels (a plain click still sorts), the held column is tinted and follows the pointer with its cells, the other columns slide aside as soon as its leading edge passes their middle, and on release it settles into its place and saves once, as in data grids such as AG Grid. The primary column stays first and the action column last, as Name does in Finder and Explorer, so neither can be dragged or dropped past; saved layouts are read the same way. The column menu handles are the keyboard path. Dropping on a table nobody has customized saves a layout like the column menu does, so columns the fit rules had hidden come back. Off on touch-only and compact windows.
- **Layout motion.** Showing, hiding, reordering from the menu and resetting columns animate as a view transition: headers slide to their new places and the rest of the table cross-fades, with the standard motion tokens. Resizing, window resizes and the first paint never animate, nor anything under reduced motion or in browsers without view transitions; a change that makes the table scroll sideways, or one made while it does, updates without animating.
- **Empty results.** The table keeps its header row when there are no rows, as file explorers keep columns over an empty folder and data grids show their empty state in the body; the empty message sits in the body, so sorting and the column menu stay reachable and the page does not jump when a filter empties the list. The body does not scroll sideways while empty. Every collection builds its message with `CollectionEmpty`: "No {noun} found" with an optional reason, or "No {noun} match these filters" whenever a filter chip is shown, Public included.
- **Saved shape.** `preferences.hub.tables[tableId] = { columns: [{ id, hidden?, width? }] }`, in display order. `hidden: false` on a column that is hidden by default marks a default-hidden column the person turned on. Unknown ids are ignored, new columns appear at their default position and visibility, and a reset removes the entry. Values are validated with zod like the other Hub preferences.
- **What a `tableId` covers.** One layout per table definition, shared by every page that renders it: the datasets layout applies on Data, in project data and on instrument pages. A column a page leaves out (Project inside a project, a grouped-by column) is not shown or offered in that page's menu but keeps its saved place. Tables with different columns, such as Ingestion and its request history, have their own `tableId`; they line up because shared column ids get the same default widths, not through a shared saved layout.
- **Fitting the window.** A table nobody has customized drops columns by drop priority as space narrows, using container queries generated from the column widths (each column's threshold is the primary column's minimum plus the widths of every column ranked above it and itself), so the first paint is already right and a window resize costs no JavaScript and saves nothing. This is the responsive-table priority pattern (as in DataTables Responsive) and applies only to defaults. Once the person has saved a layout (columns chosen, reordered or resized), the table shows exactly their columns and never hides one for space: when they do not fit, the table scrolls horizontally with the primary column pinned at the start, as file explorers and spreadsheets do. Reset columns returns to the defaults. This replaces the hand-written per-table container-query CSS (for example the `.resource-collection-table` rules in `src/styles.css`).
- **Overflow.** Widening a column past the available width makes the table scroll horizontally instead of shrinking other columns; the primary column stays pinned at the start and the action column, with the Columns button, at the end, as data grids pin row actions. A saved primary width yields to a narrow pane: the pinned column takes at most 40% of the pane, never less than its minimum, and its resize handle stops there, so one saved layout still reads in the group pane and on a phone. Where the browser supports scroll-state container queries, a divider shows on a pinned column's inner edge while content is scrolled under it.
- **Narrow containers.** The stacked card layout below `--container-table` (and `--container-table-wide`) stays, generated by `DataTable` from the column definitions: labels from the header text (`data-label`), the primary column as the card title, the action column in its slot, and the person's hidden columns left out. Column fitting and resizing apply only above the card threshold.
- **Sorting.** Server-driven tables stay URL-driven; TanStack runs in manual sorting mode and `SortableTableHead` behavior is kept. Tables that sort locally today (the dataset Files table) use TanStack's client-side sorting, so `DataTable` supports both.
- **Pending states.** Skeleton tables (`PendingTableColumn` in `collection-state.tsx`) derive their columns from the same definitions.
- **New optional columns.** Data and Samples offer fields their rows already carry, hidden by default: size, instrument, data format, session, timestamp, public and MFID.
- **Customizable tables.** Data and Samples collections (including project data), Projects, Instruments, Users, Service accounts, Deletion requests, Join requests, the approved-deletion audit queue, dataset Files, Ingestion and its history, Post-processing, Workers and worker deployments, and Deleted files. Small tables (sign-in methods, sessions, API keys, sign-in history, a user's projects) use the shared definition for defaults but offer no column menu or resizing.
- **Rollout, one PR per phase.** 1) `DataTable` with TanStack, width tokens by kind, and Data and Samples converted with no visible behavior change except better defaults. 2) Resizing, column menu, saved layouts and window fitting on Data and Samples. 3) The remaining tables, Ingestion first, with shared layouts where tables belong together. Projects and Instruments moved first, through `DirectoryCollectionTable` (saved as `projects` and `instruments`); the user-detail projects table, Users, Service accounts and the remaining feature tables stay on the old markup for now, listed in the ESLint exemption.
- **Docs.** `docs/design-system-reference.md` says tables use no headless table package; phase 1 updates it, and `docs/architecture.md` describes `DataTable` and the saved layout.
- **Checks.** Unit tests for layout merging (saved, defaults, new and removed columns) and the fitting calculation; e2e for resizing saving once on drag end, a window resize not saving, a saved layout rendering on the server with the right columns, and the column menu by keyboard. The first-load budget test must keep passing.

## Left to the builder

- TanStack Table v9 API details (feature registration, state wiring) and where `DataTable` lives (`src/components/crucible/` alongside the current table pieces).
- Exact default widths per kind and drop priorities per table, within the existing tokens.
- The Columns button icon and menu layout, using existing menu components.
- How each table's existing cell components map onto column renderers.
