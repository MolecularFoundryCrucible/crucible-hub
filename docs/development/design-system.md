# Crucible Hub design system

Read this before building or changing any screen. The detailed rules live in [`design-system-reference.md`](design-system-reference.md); the live visual version is `/hub/fixtures/design-system` ([`design-fixtures.md`](design-fixtures.md)). `npm run design:check` enforces most of what follows.

## Principles

- The data is the hero. Values, files, metadata, MFIDs, and timestamps carry the visual weight; the interface recedes.
- Color means something or it is not there: resource type, state, access, selection, and the one main action. Never decoration.
- Calm and dense: neutral surfaces, few borders, quiet controls, tabular numerals for changing numbers, monospace for identifiers.
- Both themes get equal care. Dark mode is designed, not inverted.
- Accessibility is a release property: WCAG 2.2 AA in both themes.

## Brand colors, one job each

| Color               | Value     | Job                                                                                               | Never                                         |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Crucible dark blue  | `#031e2d` | Ink and primary action in light mode; sidebar in dark mode                                        | Large decorative fills                        |
| Crucible light blue | `#a8c4cd` | Quiet surfaces in light mode (sidebar, selected, pressed); primary action in dark mode            | Text or thin lines on light surfaces (1.8:1)  |
| Crucible orange     | `#ff6600` | "You are here" (nav marker, selected group, active tab, current graph node) and the warning state | Primary actions, other status, stripes, glows |

`selection` and `warning` use `#ff6600` in both themes. It is only 2.9:1 on white, so in the light theme it may mark a state only when a second, non-color cue also shows that state (bolder text, darker text, or a switch's thumb position), and warning text and icons use the darker `warning-text` role (`--palette-orange-7`, 6.2:1 on the warning tint). Resource-type colors (dataset, sample, project, instrument, person, service account, file) and status colors (success, info, destructive) are separate roles and never borrow brand colors.

## Control states

| You are showing                            | Control                                       | Color                                                |
| ------------------------------------------ | --------------------------------------------- | ---------------------------------------------------- |
| A setting that takes effect immediately    | `Switch`                                      | `primary` when on                                    |
| A setting that raises access or risk       | `Switch variant="warning"`                    | `warning` when on                                    |
| A choice applied later, or picking several | `Checkbox`                                    | `primary` when on                                    |
| One of a few options or views              | `SegmentedControl`                            | `action-selected` with a 3:1 edge on `segment-track` |
| A temporary mode on a button               | `aria-pressed` or `data-active` on a `Button` | `action-pressed`                                     |
| Where you are in a vertical list           | `selection-marker`                            | `selection` bar at the left edge, in both themes     |
| Where you are in horizontal tabs           | `resourceSectionActiveProps`                  | `selection` underline                                |

Each navigation tree shows one marker: the top-level destination carries it, and a child inside it shows only the selected fill. Ghost `Button`s get the marker from `aria-current="page"`, and `SidebarMenuButton` from `isActive`, so feature code never draws its own.

## Tokens

Two layers, both only in `src/styles.css`:

1. **Palette** (`--palette-neutral-*`, `--palette-blue-*`, `--palette-orange-*`): raw values. Only roles reference them.
2. **Roles**: named by job, swapped per theme. Components and features use role utilities only (`bg-card`, `text-muted-foreground`, `border-border-strong`).

| Need                                  | Role                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| Page, card, popover surface           | `background`, `card`, `popover`                                                 |
| Body and secondary text               | `foreground`, `muted-foreground`                                                |
| Divider, card edge                    | `border`                                                                        |
| Input or icon-only control edge (3:1) | `border-strong`, `input`                                                        |
| Text-button edge (soft)               | `action-border` on `action-surface`                                             |
| Hover, pressed                        | `action-hover`, `action-pressed`                                                |
| Selected list item                    | `secondary` plus the `selection-marker` utility                                 |
| Selected segment and its track        | `action-selected`, `action-selected-border`, `segment-track`                    |
| Main action                           | `primary`, `primary-hover`, `primary-foreground`                                |
| Current location, selection marker    | `selection`                                                                     |
| Focus ring                            | `ring`                                                                          |
| Dialog and sheet backdrop             | `overlay`                                                                       |
| State                                 | `success`, `warning`, `info`, `destructive` (tinted surface plus semantic text) |
| Warning text and icons                | `warning-text`                                                                  |
| Resource type                         | `resource-*`                                                                    |

A missing role is a design-system change in `src/styles.css`, never a local color, arbitrary value, or inline `color-mix`. Tailwind's default palette is disabled.

## Actions

| Tier        | Variant                            | Use for                                                      | Examples                                                       |
| ----------- | ---------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------- |
| Primary     | `default`                          | The one main action of a view, or the commit ending a flow   | Save, Create, Submit, page-header Create                       |
| Secondary   | `outline`                          | Deliberate actions that change data or open a flow that will | Add files, Choose project, Make private, Cancel                |
| Tertiary    | `ghost`                            | Frequent, reversible, mode-entering, or navigational actions | Card Edit, Edit/Done, Refresh, copy, print, row open, view all |
| Destructive | `destructive`, `destructive-solid` | Remove, revoke, delete; solid only for the final confirm     | Remove access, Confirm delete                                  |
| Warning     | `warning`                          | Administrator view controls only                             | Administrator view                                             |

- One primary per view. The top-bar Create menu is chrome and stays outline.
- Create follows position: solid in a page header, outline in a toolbar, card, or the top bar.
- Pick by stakes and frequency. When in doubt, choose the quieter tier.
- Icon-only buttons are `IconButton`, which takes one `label` for the accessible name and the tooltip; icon-only outline buttons get the strong border automatically.
- Icons beside text use `size-icon-label` (16 px) with 14 px text and `size-icon-supporting` (14 px) with 12 px supporting text; never a raw `size-*` for identity icons.
- No other variants exist. TypeScript rejects anything else.

## Motion

- Motion explains change; it never decorates. Use a role from [the motion roles](design-system-reference.md#motion), never a raw duration, curve, or `z-*` value.
- Overlays get their motion and layer from `src/components/ui`; do not add timing classes to them in feature code.
- Wrap reloading content in `PendingRegion` and time other indicators with `useDelayedFlag`, so nothing flashes on fast responses.
- Build first-load placeholders from `CollectionTablePending`, `TablePending`, `ResourceListPending`, and `PendingName` in `collection-state.tsx`, shaped like the content they replace.
- New list items fade in through `useEnteringKeys` with `enterMotionClassName`; conditional sections open through `Reveal`.
- Keep dialog content until its close animation ends; reset state in `onOpenChangeComplete`, not when `open` becomes false.

## Decoration

- No accent stripes, colored top or left bars, gradient glows, or colored card borders to make something look designed.
- Identity comes from the resource icon in its tinted icon well, the title, and content.
- Cards are for contained groups; flat rows and tables are the default for lists.

## Do and don't

| Do                                                                               | Don't                                                           |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `<Button variant="ghost">Edit</Button>` on a read-first card                     | An outlined or solid Edit competing with the card's data        |
| Two equal page-header actions solid side by side (Create sample, Create dataset) | A solid action in the top bar and another in the header         |
| `bg-secondary` via `aria-current="page"` for a selected list item                | A custom selected color in feature code                         |
| Status as `<Badge variant="warning">Retrying</Badge>`                            | A custom warning color in feature code                          |
| Add a role to `src/styles.css` when a job is unserved                            | `bg-[color-mix(...)]` or a hex value in a component             |
| Save, Create, Print                                                              | "Save scientific metadata", filler helper text                  |
| `<InlineError>{error}</InlineError>` beside the action that failed               | A hand-written `text-destructive` paragraph with `role="alert"` |

## Checks

- `npm run design:check`: rejects raw colors, inline styles other than CSS custom properties (`style={{ "--name": value }}`, for runtime values such as a resized width), arbitrary values, primitive typography, raw buttons, and visual `Button` overrides outside `src/components/ui`, rejects raw motion values and numeric layers everywhere, rejects hand-written error messages (use `InlineError`, `SaveError`, or `FieldError`), then checks every role pair for WCAG 2.2 AA contrast in both themes. It also reads every stylesheet: no raw colors outside the theme, container and media queries in range syntax (`width < --theme(--container-table)`), and window queries only through `--theme(--breakpoint-*)`.
- `tests/e2e/design-system.spec.ts`: the fixture page has no detectable accessibility violations in light and dark.
