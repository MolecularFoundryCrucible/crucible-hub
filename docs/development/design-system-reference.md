# Crucible Hub design system reference

Start with the quick reference in [design-system.md](design-system.md); this document holds the detailed rules behind it. The live specimens are at `/hub/fixtures/design-system` ([design fixtures](design-fixtures.md)). The decision to own the system is [decision 0003](decisions/0003-owned-design-system.md); motion is [decision 0036](decisions/0036-centralize-motion.md).

Hub shares Lens's semantic hierarchy and state discipline, not its phone dimensions, navigation, or Material defaults. Use semantic meaning before appearance, calm dense rows and tables, explicit accessible states, native HTML before managed primitives, full usable MFIDs, and one behavior across light and dark themes.

## Ownership

| Layer                        | Owner                        | Primitive values           |
| ---------------------------- | ---------------------------- | -------------------------- |
| Palette, roles, and themes   | `src/styles.css`             | Allowed only here          |
| Controlled shadcn primitives | `src/components/ui`          | Shared tokens only         |
| Crucible domain components   | `src/components/crucible`    | Semantic tokens only       |
| Feature screens and routes   | `src/features`, `src/routes` | No primitive visual values |

Generated primitives enter `src/components/ui`, are reviewed, and become Hub-owned source. Feature code never introduces colors, arbitrary values, shadows, type sizes, spacing, radii, breakpoints, layers, or motion timings; a missing role is a design-system change.

## Typography

Noto Sans and Noto Sans Mono are self-hosted (`--font-mono` backs every `font-mono` use, code blocks, and the metadata editor). Semantic utilities own each role completely, so feature code does not rebuild roles from size, weight, line-height, or tracking utilities. Use tabular numerals for changing data, selectable monospace MFIDs, and no interface text below 12 px.

| Role                                      | Size / line height / weight | Use                      |
| ----------------------------------------- | --------------------------- | ------------------------ |
| `title-page`                              | 28 / 36 px / 600            | Route title              |
| `title-entity`                            | 24 / 32 px / 600            | Entity title             |
| `title-section`                           | 18 / 28 px / 600            | Section, dialog, group   |
| `body-prominent`                          | 16 / 24 px / 400            | Spacious body and inputs |
| `body`, `identifier`, `label`             | 14 / 20 px / 400 or 600     | Rows, MFIDs, controls    |
| `supporting`, `label-compact`, `overline` | 12 / 16 px                  | Secondary content        |
| `metric`                                  | 24 / 32 px / 600            | Bounded summary          |

- Read-only field labels in cards use the semibold `label` role in muted foreground; values use `body` or `identifier`.
- `supporting` is for hints, secondary identifiers, dense metadata keys, and supplementary status.
- In tables, headers and each row's record name use `label`; links to other records in secondary columns use `body`, so each row has one emphasized name.
- Group headings above labelled controls (sidebar groups, Filters sections) use muted `label-compact`.
- Instructional copy and confirmations put a referenced resource's name in strong text; accessible names stay plain.

## Spacing, sizing, and layers

- Spacing uses a 4 px base and named roles; radii are 4, 8, 12, and 16 px roles.
- Primary touch controls are at least 44 px. Dense pointer rows may be 36 px when each target is at least 24 by 24 px, separated, and keyboard reachable.
- Elevation: `level-0` flat, `level-1` sticky or raised, `level-2` menu or popover, `level-3` modal. Prefer surfaces and borders to shadow.
- Layers, lowest to highest, applied as `z-(--layer-*)`: `raised`, `graph-overlay`, `graph-action`, `sticky`, `floating-utility`, `navigation`, `route-progress`, `modal`, `popover`, `toast`, `tooltip`. Popovers sit above modals because pickers and menus open inside dialogs and the inspector, and tooltips sit above toasts so a toast's Close button can show its tooltip.

## Color and themes

The palette (`--palette-neutral-*`, `--palette-blue-*`, `--palette-orange-*`) holds raw OKLCH values anchored on the three Crucible brand colors; only roles reference it. Roles are the only colors components use, themes swap only roles, and Tailwind's default palette is disabled. Every role with a light value also defines a dark value, which the contrast check enforces. Do not derive hierarchy with arbitrary foreground opacity.

Resource roles: datasets jade-emerald, samples plum-magenta, projects cobalt, instruments brass-gold (distinct from the orange selection role), people cerulean, service accounts indigo-violet, and files steel-slate. Combined Data navigation uses the dark-blue and light-blue brand pair. Renderers such as the graph use the same resource roles. Type, state, permission, and lifecycle always also use text, icon, shape, position, or pattern.

Theme is light, dark, or system. It is resolved before first paint, sets `color-scheme`, follows system changes only in system mode, and persists only the preference.

## Badges and status

- Status badges use a quiet tinted surface: success for Valid, Complete, Active; info for pending, queued, running, processing; warning for maintenance, retrying, limited results, attention; destructive for failed, invalid, decommissioned.
- Labels and tones come from one catalogue in `src/lib/status.ts`, keyed by kind of record because one word can carry a different tone per kind. `StatusBadge` renders them in sentence case.
- `VisibilityBadge` pairs the `public` (info-tinted) or `private` (neutral) variant with a globe or lock icon.
- `AccessRoleBadge` never uses hue: `emphasis` for roles that manage access (Owner, Admin), `outline` for roles that change data (Editor, Contributor, platform Support), `muted` for read-only or none. Owner adds the `OwnerRoleIcon` crown and reads as Lead on projects and Manager on instruments.

## Motion

Motion explains change and never decorates. Durations are `--motion-fast`, `--motion-standard`, and `--motion-deliberate` (120, 180, 240 ms) with `ease-standard`, `ease-enter`, and `ease-exit`; entering decelerates, leaving accelerates and is one step shorter. Every animated element uses one role:

| Role               | Used for                                            | Enter                                                  | Exit                              |
| ------------------ | --------------------------------------------------- | ------------------------------------------------------ | --------------------------------- |
| `press`            | hover, press, focus, and selection color            | fast, standard easing                                  | same                              |
| `anchored-overlay` | menus, popovers, comboboxes, hover cards, tooltips  | fast, fade plus 95% scale                              | fast, fade                        |
| `modal`            | dialogs, alert dialogs, and backdrops               | standard, fade plus 95% scale                          | fast, fade                        |
| `sheet`            | side sheets and the resource inspector              | deliberate, slide from its edge plus fade              | standard                          |
| `toast`            | notifications                                       | standard                                               | fast                              |
| `reveal`           | conditional sections opening in place               | standard, height plus fade                             | standard                          |
| `content-enter`    | new rows, appended pages, swapped panels            | standard, fade                                         | none                              |
| `navigation`       | route changes, section tabs, Previous and Next      | none                                                   | none                              |
| `layout`           | sidebar collapse, inspector docking, graph relayout | standard; graph relayout and viewport moves deliberate | same                              |
| `pending`          | dimming a reloading region                          | fast fade after the indicator delay (200 ms)           | fast                              |
| `progress`         | route progress bar and inline spinners              | bar after 500 ms, spinners after the indicator delay   | bar finishes to full width, fades |

Shared pieces, each with one home:

- Overlay primitives in `src/components/ui` apply their role from `src/lib/motion.ts` as CSS transitions on Base UI `data-starting-style` and `data-ending-style`; feature code never sets overlay timing or layers.
- `Reveal` opens conditional content; `enterMotionClassName` with `useEnteringKeys` fades in only items that arrive after the first render.
- `PendingRegion` marks a reloading region with `aria-busy` and dims it only after the indicator delay; `useDelayedFlag` delays other indicators such as `DelayedPendingIcon`.
- Dialog content keeps its state until the close animation ends, through `onOpenChangeComplete` or `useExitSafeMount`.
- Script-timed motion reads tokens through `motionDuration`, which returns 0 under reduced motion.
- Timings only script uses (hover delays, debounces, feedback durations, timeouts) are named in `src/lib/timing.ts`.
- A button that waits on a request gets the request state through `Button`'s `pending` prop, never through `disabled`. `pending` disables it with Base UI's `focusableWhenDisabled`, so it keeps focus and ignores presses, and keeps it focusable whenever it is disabled for another reason. A label that changes while pending names the button through `aria-labelledby`. `aria-busy` marks regions, never buttons. Lint rejects request state in a button's `disabled` and a pending icon on a button without `pending`. Copy controls confirm for 2 seconds through `useCopyFeedback`.
- Navigation is instant, including section tabs and Previous and Next: frequent actions should not wait on motion, and a view transition ignores input while it runs. Slow loads show the route progress bar. Lint rejects the router's view transition options.
- In-page view transitions, such as hiding the group list, go through `withViewTransition` in `src/lib/view-transitions.ts`.
- Pressed buttons move down 1 px, except inside a `ButtonGroup`, where the pressed button darkens instead so the joined edges stay aligned.

One reduced-motion block in `src/styles.css` removes movement: overlay scale and slide, `Reveal` height, graph motion, view transitions, and smooth scrolling. `npm run design:check` rejects raw durations and curves, `transition-all`, raw timing numbers in client code outside `src/lib/timing.ts`, arbitrary or numeric timing utilities, keyframe animation classes outside `src/lib/motion.ts`, and numeric `z-*` layers everywhere under `src`.

## Identity

- `PersonIdentity` presents people and service accounts (`inline`, `collection`, `stacked`, `avatar`). Service accounts use the robot icon and service-account violet; the API account-type field decides, and icon shape plus accessible name keep it independent of color. Shared presentations show `@username`; titles, labelled fields, copied values, and accessible names use the raw username.
- `ResourceIdentity` shows the type icon, name, optional context, and optional MFID. Unnamed samples and datasets read `Untitled sample` or `Untitled dataset`; projects and instruments fall back to their ID, then MFID.
- `PersonLink` and `ResourceIdentityLink` link every reference to a person, project, or instrument through `IdentityHoverCard`. A record's own name in its row, breadcrumbs, search results, and group headers is a plain link. Cards never hold information needed to navigate or understand the row.
- `TruncatedText` shows cut-off text in the Hub tooltip. Native `title` tooltips are used only on `<time>`.
- Tooltips open after `tooltipDelayMs` of hover and at once on keyboard focus; once one has closed, the next opens at once within `tooltipWarmupMs`.
- `MfidText` owns identifier typography; `MfidValue` adds copy. `MfidQrCode` renders the MFID with a quiet zone and a Print action, and the Identity card sizes it from its own width.
- The QR scanner shows a square viewfinder framed in the `scan-frame` role, keeps scanning after an unrecognized code, and offers `IdentifierInput` as a manual fallback.
- Timestamps display in the viewer's time zone (`Sep 6, 2026, 14:32`), formatted on the server from the `crucible_hub_time_zone` cookie, or in UTC until hydration without it. Editing uses native local date-time controls.
- One-time secrets use a read-only monospaced `IdentifierInput` with a copy action and say the value cannot be shown again. Secrets never appear in rows, notifications, links, or persistent UI state.

## Icons and actions

Routes and features import Lucide icons only through `src/components/crucible/icons.ts` or semantic icon wrappers. Icons beside 14 px text use `size-icon-label` (16 px) and beside 12 px text `size-icon-supporting` (14 px); button icons keep `buttonVariants` sizing. Decorative icons are `aria-hidden`; icons in buttons declare `data-icon="inline-start"` or `"inline-end"`. Icon-only controls are `IconButton`, whose required `label` is both the accessible name and the tooltip, and are reserved for obvious low-risk actions. Lint rejects an icon size on a plain `Button`. No emoji or logo is a UI icon.

Recurring actions are owned by shared components:

- `EditableCardTrigger` and `EditableCardActions`: read-first card Edit, Cancel, Save, and pending feedback.
- `CreationFormActions`: creation Cancel and submit with multi-stage retry labels.
- `ManagementToggle`: ghost Edit and Done for inline list management, using `data-active` because its name already includes the visible word.
- `ResourceFullPageLink`, `CardViewAllLink`, and `ResourceCreationLink`: canonical navigation and creation links.
- `RotateCredentialAction`, `AccessGrantListActions`, and `UnlinkRelationshipAction`: key rotation, access list footers, and relationship unlinking.
- `RefreshButton`: refresh that stays focusable while pending, with a spinning icon and last-updated tooltip.

Button variants are summarized in [design-system.md](design-system.md#actions). Further rules:

- Outline icon-only sizes (`icon`, `icon-xs`, `icon-sm`, `icon-circle`, `table-action`) use the 3:1 `--border-strong`.
- Below the `labels` threshold, page actions shorten to icons and `CompactLabelTooltip` names them.
- Confirmation footers show only text and `PendingIcon`, not the trigger icon.
- A `Button` that renders a link sets `nativeButton={false}`.
- Feature `className` on a `Button` may set layout only (width, flex, alignment, position).
- `SegmentedControl` serves small exclusive choices; long option sets switch to `NativeSelect` below the `labels` threshold.
- `Switch` owns toggle dimensions and variants, including `warning` for Administrator view.
- Every enabled control that activates on click uses the pointer cursor.

## Shell and page composition

- The sidebar uses the square Hub logo, a light-blue surface in light mode and dark blue in dark mode, and the orange `selection` marker for the current destination. Collapsed, it shows Recent as one menu and Administrator view as a shield icon. Its edge is a `WindowSplitter` that resizes it between `--sidebar-width-min` and `--sidebar-width-max`. Dragged below the minimum it gives way by up to 2 rem without fading, then snaps to the icon rail past half the minimum, and snaps open again if dragged back; releasing short of the snap springs it back to the minimum. Enter collapses or expands it, and a double-click on the rail expands it.
- Sign-in and sign-in error pages use a centered card without the sidebar.
- Page headers have one title, an optional resource icon well (`.entity-icon-well`), and actions that stay beside the title at every width. Detail pages draw a rule under the header; directories set `divider={false}`.
- Breadcrumbs stay on one line: ancestors shrink first, the current page last, and every truncated segment has a tooltip and full accessible name.
- Section tabs use 2.5 rem targets and an orange underline for the active tab; contextual creation actions and `RefreshButton` sit at the right of the tab row. Sample and dataset Overview adds `ResourceSiblingNavigationControls`.

| Width role  | Content                                           | Behavior                                                 |
| ----------- | ------------------------------------------------- | -------------------------------------------------------- |
| Action      | A short explanation and one action                | Capped track sharing a row with peers; stacks on compact |
| Reading     | Forms, access lists, members, prose               | Full width up to the reading boundary                    |
| Wide detail | Summary, identity, files, relationships, metadata | Spans within the seven-column detail grid                |
| Workspace   | Tables, search results, files, graphs             | Full content width with local containment                |
| State       | Missing, unavailable, and recovery content        | Centered state boundary                                  |

Grids use DOM order and auto-placement, never CSS `order` or masonry, so omitted cards collapse naturally. Lists that can grow without bound show 10 rows and expand in place with Show all. Lists use flat rows (`ResourceList`) or tables; cards are for contained groups, summaries, empty states, and metrics. Scientific metadata uses the searchable tree renderer with `Disclosure` rows and an expand-all control.

## Tables and collections

The Data and Samples collections, project data, instrument Datasets, and the Projects and Instruments directories render through `DataTable` (`src/components/crucible/data-table`); directories use `DirectoryCollectionTable` with column definitions in `directory-columns.ts`, and lint rejects `@/components/ui/table` in features outside a list of tables not yet moved. `DataTable` uses TanStack Table as a headless layer under the `Table` primitives and keeps semantic table markup. Column definitions carry a header, `kind`, width in rem, drop priority, and content renderer; a scoped container-query style generated from the widths decides which columns fit until the table is customized, and containers narrower than `--container-table` keep the stacked card layout. Data and Samples headers carry a resize handle (`role="separator"`, labeled "Resize <column> column") on every column's trailing edge except Open, including Name, a `WindowSplitter` that saves on release. Widening a column takes the room from the columns after it, in proportion to what each can spare, down to a readable width (7 rem, 7.5 for dates), and then the table scrolls sideways; narrowing gives the room back to them. Columns the person sized (`sized` in the saved layout) give way last and take room back only when no others can. The columns before it stay put. Double-clicking a divider fits its column to the header and the loaded rows. The first drag fixes the width of every visible column and saves columns the fit rules had hidden as hidden. A customized table (one with a saved layout) has no fit rules: it keeps every chosen column and the Name column sticky at the inline start. Its layout also saves how far the columns exceeded the pane (`overflow`), so in a narrower pane they give way together the same way, and in a wider one Name takes the extra room. The Open column header holds a Choose columns button, also opened by right-clicking a header, with a drag handle (arrow keys move it too), a checkbox and the label per column, and Reset columns. Dragging a header (past a few pixels) reorders its column: the held column is tinted and follows the pointer, the columns it passes slide aside while it is dragged, Escape cancels, and the drop settles it into place and saves the layout once. Name stays first and cannot be dragged or dropped before. The Open column stays pinned at the inline end, so Choose columns remains reachable however wide the columns are. Changing the layout from the menu or by reset animates the columns into place as a view transition, skipped for reduced motion and when the table overflows its container. With no results the table keeps its column headers above the empty message. Resize handles, header dragging, and the column menu apply only above the card breakpoint, and the handles are hidden on touch-only devices (`(hover: none)`). Column alignment comes from the `kind` prop on `TableHead`, `TableCell`, and `SortableTableHead`:

| Kind      | Content                            | Alignment               |
| --------- | ---------------------------------- | ----------------------- |
| `text`    | Names, identifiers, people, status | Start (default)         |
| `numeric` | Sizes, counts, quantities          | End, tabular numerals   |
| `date`    | Dates and times                    | Start, tabular numerals |
| `action`  | Trailing row actions               | End                     |
| `select`  | Row selection checkboxes           | Center                  |

- Sortable headers are named by their column and expose the order through `aria-sort`; `TableSortControl` replaces them when rows stack. A first click sorts dates, sizes, and roles largest or newest first and text A to Z (`defaultSortDirection`); every column the API can order is sortable.
- A resource or person name is the row's only navigation target. Stored file names open in a new tab and say so.
- Compact layouts reflow rows into labelled stacked records or bounded table scroll, never page-wide horizontal scroll.
- Selecting rows in a review table replaces the column headings with bulk actions.
- Every directory wraps its toolbar and results in `CollectionSection` and uses `CollectionToolbar`: what is shown on the left (type switch or search, then filters), how it is shown on the right (`Group by`, Refresh).
- Grouped directories show their group list beside the table from `directory-split`, and above it when narrower. Group rows show no icon unless it differs between rows, and names wrap in full: words hyphenate, and sessions break where they must. Stacked, a chosen group hides the list. The list's header icon is also its Hide button, with or without a chosen group, and shows the hide icon on hover or focus; above the table, a Show button brings the list back beside a group switcher (previous, a searchable list of the loaded groups, next), and focus moves to whichever control stays visible. Side by side, the list is a flush pane under the toolbar that runs to the bottom of the window and scrolls its groups on its own, with its column headings pinned and the chosen group scrolled into view; in windows shorter than `--window-height-group-pane` (36 rem) it scrolls with the page. Its right edge is a WAI-ARIA window splitter, shown as a rule, that sets its width between 14 rem and half the content: drag it, or use the arrow keys, Home, and End; double-click restores the default. Every splitter and the collapsed sidebar rail use the `--cursor-splitter` cursor, `col-resize`. Dragging below the minimum pulls the list left and fades it; past half the minimum it snaps into the Show button and group switcher above the results, and snaps back if dragged out again, so releasing there hides the list. Enter hides it too. Hiding and showing run as a view transition: the list slides out or in from the left while the results move into place. The width is a CSS custom property set inline and saved in a presentation cookie, so the server renders it. Grouping by project, owner, instrument, session, or data format drops that column from the table and the column menu.
- `CollectionFilterPanel` is a sheet of `FilterSection`s using `FilterValuePicker`, `FilterChoice`, and `DateRangeFilter`. It edits a draft: Reset restores defaults, and Apply reads Show N with the draft's count. Applied filters show as `RemovablePill`s with Clear all.
- Directory search fields debounce 250 ms with a three-character minimum, as the top-bar search does.

## Forms and overlays

- Every control has a label, grouping, announced validation, and distinct required, optional (muted `(optional)`), disabled, read-only, pending, and failed states. Drafts survive failure.
- Identifier inputs with a live availability check use `src/components/forms/identifier-fields.tsx` and `useSlugConflict`.
- Facet-backed sample and dataset fields use `FacetCombobox`, which lists existing values with counts and offers `Create "<value>"`.
- Confirmations use `ConfirmationDialog`: `kind="dialog"` for reversible changes, `kind="alert"` for consequential or destructive ones.
- A message inside a panel or dialog uses `Alert` with a leading icon: the default variant for what an action needs, `warning` (with `WarningIcon`) for a consequence to weigh, and `destructive` for a failure. `npm run design:check` rejects hand-tinted warning or destructive surfaces.
- Overlays avoid stacking. A dialog over a modal sheet keeps a transparent backdrop, and the sheet dims through `data-nested-dialog-open`.
- Dialogs stay within the viewport, scroll internally, and keep their footer visible. The dialog's gap spaces its header, content and footer, so those sections take no margin of their own (`npm run design:check` enforces this for headers and footers).
- A dialog or sheet opens with focus on its first focusable content; when its corner Close button is the only one, the popup itself takes focus so the Close tooltip does not open with it.

## Responsive layout

Window classes set the shell; content thresholds set everything inside it. Both are tokens in `src/styles.css` (`--breakpoint-*`, `--container-*`), `src/lib/window-class.ts` mirrors the window classes for scripts, and the browser reports its class in the `crucible_hub_window` cookie so the server renders the right navigation.

| Window class | Width                             | Navigation                    | Inspector           | Top bar and margin                                            |
| ------------ | --------------------------------- | ----------------------------- | ------------------- | ------------------------------------------------------------- |
| compact      | below `--breakpoint-md` (48 rem)  | drawer                        | modal sheet         | icon-only Create, avatar only, no shortcut hint; 16 px margin |
| medium       | from `md` (48 rem)                | icon rail, expandable unsaved | modal sheet         | full top bar; 24 px margin                                    |
| expanded     | from `lg` (64 rem)                | saved sidebar choice          | non-modal overlay   | full top bar; 32 px margin                                    |
| wide         | from `--breakpoint-wide` (90 rem) | saved sidebar choice          | docked preview pane | full top bar; 32 px margin                                    |

The side margin is `--page-margin`, used through the `page-margin` utility by the top bar, page, footer, and Back to top. Vertical page spacing stays at `--spacing-page-block` (24 px) at every width.

Inside the shell, `main` is the named `content` container, and cards, sheets, dialogs, field groups, and tables are containers too. Queries measure the content box.

| Threshold         | Width  | Used for                                 |
| ----------------- | ------ | ---------------------------------------- |
| `fields`          | 22 rem | Two fields or a label beside its value   |
| `identifier-icon` | 26 rem | The MFID field icon                      |
| `table-columns`   | 30 rem | Optional table columns                   |
| `fields-wide`     | 34 rem | Three fields side by side                |
| `labels`          | 42 rem | Page action labels; below it, icons only |
| `split`           | 48 rem | Page grids split into columns            |
| `directory-split` | 56 rem | Group directory beside its table         |
| `table-detail`    | 56 rem | Processing table detail columns          |

## Resource inspector

The inspector is one adaptive shadcn Sheet whose mode follows the window class above ([decision 0037](decisions/0037-adapt-resource-inspector-to-viewport.md)); URL and history behavior are in [decision 0008](decisions/0008-inspect-linked-resources-in-place.md).

- Non-modal modes have no backdrop. An outside press on nothing interactive or Escape closes it; scrolling and focus movement do not, and its scrolling stays inside it.
- The docked pane keeps the last preview while navigating, never shifts the layout, shows a hint while empty, and can be hidden from the top bar. Its left edge is the same window splitter as the group list (`WindowSplitter`): drag or arrow keys resize it between `--spacing-inspector-width-min` and 40% of the window, double-click resets it, and dragging it closed or pressing Enter hides the pane and returns focus to the top-bar toggle.
- A top bar holds Back (through in-panel history, or close) and Close. The header shows the resource icon well, name (two lines at most), MFID, any deletion-request status, and Open.
- Sections: Context, Thumbnails (datasets), Files (datasets, 10 at most before expanding), Relationships (no editing), and Scientific metadata. The footer holds Open and Print label; sample and dataset footers add Delete or its deletion-request status.
- Opening focuses the heading; closing restores focus to the trigger or a stable heading without moving the page.

## Resource graphs

Behavior is in [decision 0026](decisions/0026-explore-bounded-resource-graphs.md) and the graph controls in [information architecture](information-architecture.md#sample-and-dataset). Presentation:

- React Flow with ELK Layered in a worker, on a recessed `--graph-surface` with `--graph-card` nodes. All dimensions, colors, line styles, zoom limits, and spacing come from tokens.
- Nodes are neutral with a `--border-strong` edge; the resource icon badge carries type, hover tints the edge with the resource role, and the current resource has the selection edge and a Current label.
- The line style shows the relationship: a solid arrow for derived from, a solid line with a diamond at the whole for part of (as in UML composition), a dotted arrow for unspecified lineage, and a dashed line without direction for associations. The legend lists the ones shown.
- Associated datasets sit beside their sample (`groupAssociatedResources`): to its right from top to bottom, or indented below it from left to right. A dataset whose own lineage is shown gets a clear path to its relatives, so no line passes behind an unrelated record.
- The toolbar and legend are bars above and below the canvas, so they never cover a record.
- Scrolling over the canvas scrolls the page and shows a hint to hold Ctrl or Command to zoom; in fullscreen, scrolling zooms.
- Expansion buttons (`icon-circle`) attach to the node edge in the direction they expand and are always visible.
- The canvas grows to the bottom of the window (`data-fill-window`), with `--spacing-graph-canvas` as its minimum height. The first view never zooms out below `--graph-readable-zoom`; Fit all resources can.
- Hovering a node highlights all its ancestors and descendants and its direct associations, and fades the rest. A previewed node keeps a ring and fades nothing. Clicking the empty canvas closes a preview that floats over it; a docked one stays.
- On touch, one finger scrolls the page outside fullscreen and two fingers pan and zoom. Tapping an unselected node highlights it; a second tap opens the inspector.
- Fullscreen puts the whole page in fullscreen with the graph covering it, so the inspector, menus, and tooltips work as usual.

## Feedback and recovery

- Pending states keep breadcrumbs, navigation, controls, labels, headings, and table headers visible and replace only unresolved values with shape-matched skeletons (`PanelState`, `PanelUpdateError`).
- Loading, empty, unavailable, error, refreshing, stale, partial failure, disabled, permission-limited, and destructive states are distinct and announced in text.
- Paginated collections show loaded and total counts, auto-load near the end with a `Load more` fallback, stop on error while keeping loaded rows, and offer Back to top.
- Placeholder data never bridges incompatible ownership, filter, scope, type, status, or search contexts.
- Errors stay in their panel, row, file, dialog, or field, formatted by the shared safe formatter so correlation references remain. Route error boundaries keep the nearest stable shell and reload the document on Vite preload errors.
- A button that repeats a failed request reads `Retry` or `Retry <thing>`; sentences around it say "Try again". Lint rejects `Try again` as a label.
- Toasts acknowledge short completed mutations whose result is already visible. Validation, errors, warnings, progress, destructive outcomes, partial completion, one-time credentials, and copy feedback stay inline.
- An error toasts only when nothing on screen owns the failed action: a preference saved in the background, or Administrator view, which several controls switch. Lint flags other `notifyError` calls.

## Accessibility and validation

Target WCAG 2.2 AA in both themes: keyboard operation without traps, visible unobscured focus, 4.5:1 text and 3:1 large text and boundaries, 200 percent zoom, text-spacing overrides, reflow at 320 CSS px, target sizes, announced async status, correct landmarks and semantics, and nothing that requires color, hover, drag, precise pointing, or animation. Keyboard shortcuts are listed in the Shortcuts dialog and never fire while typing or inside a dialog, and Preferences can turn off the character key shortcuts (`?` and the `G` sequences); `F` acts only on a focused graph node. Graphs have a non-visual alternative through focusable nodes, the Relationships card, and the inspector.

Validation uses the fixture pages, `npm run design:check` (token policy, raw buttons, uncatalogued icons, and contrast for every role pair in both themes), component tests, and the Playwright suite in `tests/e2e`. Screenshots are local review artifacts and are not committed.
