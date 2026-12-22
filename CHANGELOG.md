# Changelog

Notable changes to Crucible Hub for users, operators, contributors, and downstream integrations. Releases follow Semantic Versioning and deploy from `vX.Y.Z` Git tags.

The public surface that versions protect is shareable URLs and their search parameters, QR and MFID deep links, and deployment configuration (environment variables, container image, and health endpoints). A major release breaks that surface or requires manual migration, a minor release adds to it (a new route, linkable parameter, configuration option, or integration), and a patch release covers everything else, including new UI features within existing pages, visual changes, performance work, and fixes. This rule applies from 1.6.1; earlier releases counted UI features as minor.

## Unreleased

- A pending deletion stays marked on a record when the API withholds who requested it.
- Deletion requests list withdrawn requests.
- Double-clicking a table column divider fits the column to its content.
- Table columns you sized yourself give way last when another column is widened.
- Widening a table column compacts the columns after it before the table scrolls, and a saved layout adapts to the width available.
- Narrow table columns shorten dates and other text instead of overlapping.
- Graph records are larger and easier to read, and the graph fills the window.
- Graph buttons that load more records are always visible.
- Previewing a graph record no longer fades the others, and it works in fullscreen.
- Graphs place datasets beside their sample and draw each relationship type differently.
- Hovering a graph record highlights all its ancestors and descendants.
- The graph toolbar and legend no longer cover records.
- Scrolling over a graph shows how to zoom, and zooms in fullscreen.
- Clicking the empty graph canvas closes a preview that covers it.
- The upload dialog names the default store only when the project and instrument settings can be read.

## 1.10.5 - 2026-12-21

- Saving an edit form sends only the fields you changed, even when the record was refreshed while you edited.
- Removing a session encryption key signs its sessions out instead of failing every page and the next sign-in.
- Create dataset stays off while a listed file has a problem, and files that did not upload can be retried after the dataset is created.
- Removing your own access, or making a resource private that you then cannot read, is reported as done.
- Retry ingestion after replacing a file sends a new request instead of counting one made for the earlier content.
- Leaving a page or changing a search cancels its reads to the API.
- Transferring ownership refreshes the access list.
- Pasting a person's MFID into a people picker finds them.
- Next and Previous no longer pull you back to a record when you moved on while more were loading.
- A searched filter value keeps its name after you choose it.
- Signing in again from an expired file link opens the file.
- A default store changed by someone else keeps your choice and shows the message.
- Changing a pipeline's inputs after a failed start sends a new request.
- Dropped files that cannot be read show a message, and a failed thumbnail deletion shows its error in the dialog.
- File sizes of 1 TB and more are shown in TB.
- The `main` and `X.Y` image tags never move back to an older build.
- Moving to another record closes an open edit form instead of keeping its values for the next record.
- Metadata fields stay as they are, with a message, when switching to JSON or merging a file while a field is invalid.
- Metadata with whole numbers too long to keep exactly cannot be edited in the Hub, and such a number typed as a field is kept as text.
- Pinned the contract to crucible-api `v4.5.0` (`80ca9dd`); it matches `v4.4.2`, so Crucible API 4.4.2 or later is still supported.
- Data, Instruments, and Projects filter links accept several values per field and match any of them.
- The script that applies the system theme before the page loads is a fixed string instead of one built from the saved theme.
- Each release tag gets a GitHub release with its changelog section, container image digest, and minimum Crucible API release.

## 1.10.4 - 2026-12-18

- Requires Crucible API 4.4.2 or later; deploy the API first, then the Hub, in the same maintenance window. Pinned the contract to crucible-api `v4.4.2` (`26ac53a`).
- Profile username checks use the API's availability rules and say why a name is reserved, invalid, or taken.
- API requests carry the Hub request's correlation ID as `X-Request-ID`, so an error reference matches the API's logs.
- Projects and Instruments filter by creation date.
- Instruments sort by lifecycle status, shown in an optional Status column.
- Searching a filter's values finds any match, including people by username or ORCID and projects by ID, instead of only values already loaded.
- Projects filter by lead, including projects with no lead, and the role filter offers Lead and Not a member, both with counts from the API.
- Instruments filters list every manager, type, location, and manufacturer with counts from the API, instead of values from the first 1,000 instruments, and can select instruments with no type or manufacturer.
- Data, project Data, and instrument Datasets filter datasets by size, typed in decimal units such as 20 MB or 1.5 GB.
- Data and Samples tables sort by type, project, owner, MFID, and, for datasets, instrument, data format, session, and size; Projects sort by lead and your role, and Instruments by location and manager.
- Documentation is indexed in `docs/README.md`, with deployment guides in `docs/deployment/` and development references and decision records in `docs/development/`.

## 1.10.3 - 2026-12-16

- Data and Samples tables let you resize, show, hide and reorder columns, including new optional columns, and remember your layout across devices; a customized table keeps all your columns and scrolls sideways when they do not fit.
- Data and Samples tables let you drag column headers to reorder them.
- Data and Samples tables keep the Open column pinned while scrolling sideways.
- A widened Name column narrows to at most 40% of a narrow pane, such as the group view or a phone, so other columns stay readable.
- Projects and Instruments use the same table as Data: resizable, reorderable columns, a column menu with an optional MFID column, and a saved layout.
- Data, Samples and instrument Datasets tables keep their headers over empty results without scrolling sideways.
- Empty tables say when the filters, Public included, left nothing to show.
- Data and Samples tables animate showing, hiding and moving columns.
- Data and Samples tables give each column a set width by type, and drop columns in a fixed order as space narrows.
- Switching between Samples and Datasets keeps the Group by field and the chosen group when both lists offer it.
- Pages load with your saved theme on a new device or after clearing cookies, instead of switching to it after loading.
- After signing out, the sign-in page notes that you may still be signed in with the deployment's outside sign-in providers, instead of naming ORCID for every sign-in method.

## 1.10.2 - 2026-12-14

- Requires Crucible API 4.4.0 or later; deploy the API first, then the Hub, in the same maintenance window. Pinned the contract to crucible-api `v4.4.0` (`6bc4294`).
- `/account/setup` is removed; the API reviews a new account's profile before its first sign-in.
- Signing in goes to the API's sign-in page; the Hub sign-in page keeps one Sign in button for after signing out or a cancelled sign-in.
- A cancelled or refused sign-in, including leaving the API's new-account review, returns to the sign-in page with "You weren't signed in." instead of an error.
- Adding a sign-in method signs in with the provider in a popup and is confirmed on the API's own page; narrow and touch screens and blocked popups use the full page.
- The sign-in method popup closes and reports to the account page when the link fails or expires.
- Adding a login from a provider the account already uses explains that the existing login must be removed first, and a login that belongs to another account suggests asking an administrator.
- Removing your last sign-in method that can confirm a recent sign-in explains why it is refused.
- The Add sign-in method menu and the linked logins show each provider's logo when the API supplies one, and its initial otherwise.
- When an action needs a recent sign-in, the dialog's main button becomes Sign in again and repeats the action afterwards.
- You can create your own API keys that never expire, with a warning when you choose Never.
- Creating a user sends the optional ORCID as `orcid`, and Crucible assigns the new account's MFID.
- Search runs from the first character typed, including metadata search and the Users and Service accounts filters.
- Side by side, the group list is a full-height pane that stays under the toolbar while the results scroll, and dragging its divider closed snaps it into the toolbar.
- Splitters use the standard column-resize cursor.
- Opening Add files keeps the dataset page in place while the dialog loads.
- Warnings and failure messages in panels and dialogs share one Alert style.
- Warnings, upload rows, uploaded files, quick search results and the sidebar's collapsed controls open or fade in smoothly.
- Buttons in a joined group darken when pressed instead of moving down.
- Dialog footers sit at the bottom edge with even spacing above them.
- Profile cards give the Crucible ID its own row, the sign-in pages use a narrower card, and the API status details open centered above their link.

## 1.10.1 - 2026-12-10

- Projects and Instruments list alphabetically by name unless a default sort is set in Preferences.
- Pages and section tabs switch instantly, without the fade and rise, and accept clicks right away.

## 1.10.0 - 2026-12-10

- Account preferences and recently viewed history are always on, and `HUB_ACCOUNT_PREFERENCES_ENABLED` is no longer read.
- Preferences can turn off character key shortcuts such as `?` and G then D.
- Tooltips wait half a second on hover before opening, then open at once for neighboring controls.
- The sign-in and error pages show API status, and the status reports the public API address instead of the server's internal one.
- Users and Service accounts load more results when filtered by activity.
- Grouped data shows group names in full, hides the group list once a group is chosen when the list sits above the table, and drops the project or owner column when grouping by it.
- The group list beside the table can be resized by dragging its divider or with the arrow keys, keeps its width, and hides by dragging its divider closed, pressing Enter, or clicking the list's header icon.
- While the group list is hidden, a group switcher above the table steps to the previous or next group or opens a searchable list of groups.
- The docked preview pane on wide screens can be resized from its left edge, keeps its width, and hides by dragging it closed or pressing Enter.
- The navigation sidebar can be resized from its edge, keeps its width, snaps to icons when dragged past its minimum or on Enter, and snaps open again when dragged out.
- Moving to another page fades the page content while the sidebar, top bar and preview pane stay still.
- Double-clicking the edge of the group list, preview pane or sidebar resets its width.
- Account setup no longer redirects to addresses outside the Hub.
- Elevated requests are refused unless Administrator view is on.
- Fixture data in production requires `HUB_ENABLE_FIXTURES=true`, as documented.
- An ended Hub session asks you to sign in again instead of showing a retryable error, and Search reports it instead of showing empty groups.
- A pending account link survives a request for a fresh sign-in.
- A malformed cookie set by another site on the same domain no longer breaks the page.
- Quick Search shows an error when the search fails instead of spinning.
- Project groups and facet counts keep the active sample type and session filters.
- Searching a filter's values stops loading pages after a few and offers Load more.
- Saving scientific metadata after an edit conflict loads the latest version.
- The default data view preference applies to every way into Data and project data, not only the sidebar's Data link.
- Buttons that repeat a failed request read Retry everywhere.
- Failures to clear history, sync projects or add a sign-in method show next to the action instead of in a notification.
- Screen readers announce sortable columns by name, with the sort order from the header.
- Recently viewed waits for your recording preference before recording a visit.
- The lineage graph no longer shows Graph unavailable while a resource loads.
- Left and right arrow navigation between records works while a preview is docked, and creation pages no longer offer record shortcuts.
- Dialogs open above the docked preview pane, and Back to top sits beside it.
- Date filters handle days whose midnight is skipped by daylight saving time, and relative times use the selected time zone.
- A theme you choose no longer flips back while your saved preferences load.
- Warning text and icons meet contrast in light mode.
- A Skip to main content link, card titles as headings, Overview cards in reading order on narrow screens, and labelled sort selects in Preferences improve keyboard and screen reader use.
- Buttons keep keyboard focus while their request runs, and a failed download shows its reason and reference under the file name.
- Every icon-only button shows its name in a tooltip, including dialog, sheet, inspector, popover and notification Close buttons.
- Confirmations and the thumbnail viewer keep their content while closing, and a confirmation over a dialog no longer dims twice.
- Cancelling an upload during a retry wait stops it at once, and a failed lazy chunk reloads the page once instead of looping.
- Release and main-branch images publish only after CI passes on the same commit.
- The server runs on the official Nitro 3 release candidate instead of a nightly build, and `npm run audit` now covers it.
- Main-branch images link the footer to their commit instead of a nonexistent `vmain` tag, and the container health check follows `PORT`.

## 1.9.2 - 2026-12-07

- The Hub is built against the Crucible API 4.3.0 contract and needs API 4.3.0 or later.
- Creating a dataset or sample opens it without asking to discard unsaved changes.
- Ingestion workers becomes Workers and lists ingestion or post-processing worker deployments as Running, Idle when scaled to zero, or Offline.
- Each worker deployment has a page at `/admin/workers/:deployment` with its ingestors or pipelines and workers, where administrators can remove it.
- Requesting ingestion with an ingestor no worker offers any more explains why it was refused.
- Workers drops the coverage summary and worker count, and shows a worker's stores only in its details.
- A dataset's thumbnails are shown sorted by name, with numbers in natural order, instead of in the order they were added.

## 1.9.1 - 2026-12-02

- Saving scientific metadata no longer asks before removing fields, and warns instead of overwriting entries that ingestion added while you were editing.

## 1.9.0 - 2026-12-01

- A dataset's Files card and the preview pane list each file's name and size without its storage location.
- The Processing tab lists ingestion per stored file with one set of statuses, relative times and an Ingest again action, keeps request history collapsed, refreshes while ingestion runs, and shows who requested each pipeline run and with which parameters.
- Ingestion workers says whether ingestion is running and which stores no live worker reads, lists workers like the other administration pages, and shows each worker's details in a side panel.
- Files in S3-compatible stores can be downloaded, renamed, replaced and ingested like files in Google Cloud Storage.
- Project and instrument Manage tabs move to `/manage`, and old `/settings` links no longer open.
- A project's Manage tab shows join requests only while some are pending and no longer previews deletion requests.
- On narrow screens, a dataset Overview shows Files right after Thumbnails, before Relationships.
- The Processing tab and the Data page drop counts that repeated the list below them.
- Preferences sections open at `/preferences/browsing` and `/preferences/history` instead of `?tab=`.
- Create sample and Create dataset sit in the page header of projects and instruments, as outline buttons like on Data.
- Page titles stay on one line, and header buttons move below the title when there isn't room.
- Security is split into API keys, Sign-in and Sessions sections on profiles and service accounts, and old Security links open the matching section.
- Administrators can create API keys for any person or service account, including keys that never expire.
- Add files and Request ingestion choose ingestors with a searchable picker that suggests them by file extension, and new uploads default to Auto-detect.
- Add files warns when a project's or instrument's default store is no longer configured on the server.
- Administrators see registered ingestion workers and whether each is live under Ingestion workers.
- Long MFIDs wrap instead of running under their copy button in Firefox.
- When the server has more than one store, Add files offers a Store choice, defaulting to the project's, then the instrument's, then the server's default store.
- Project and instrument managers choose a default store for new uploads on the Manage tab when the server has more than one store; a save refused because the settings changed elsewhere asks to review and save again.
- Dataset admins can restore or permanently delete removed files from a Recently deleted section on the Files tab while Crucible API 4.1.0 still keeps their content.
- The Storage column on a dataset's Files tab names the store holding each file (Crucible API 4.1.0 stores), and a file whose store isn't configured on the server shows its download as unavailable instead of failing.
- The Hub is built against the Crucible API 4.2.0 contract and needs API 4.2.0 or later.
- Adding a relationship that would create a lineage cycle, or that touches a resource awaiting deletion, now says so instead of suggesting the relationship already exists.
- `/hub/fixtures/design-system` and `/hub/fixtures/scenarios` return 404 unless the server runs on fixture data, so deployments on live data no longer serve them.
- Pages download less code before they open: sign-in loads about 29% less JavaScript and CSS (284 kB instead of 399 kB gzipped) and Home about 6% less, and graph styles load only with the graph view.
- The test suite is roughly halved and follows the testing rules in `CONTRIBUTING.md`; the two browser suites merge into one run on the production build with `npm run test:e2e`, which replaces `test:browser` and `test:production`. The footer version link now names its visible text ("Version v1.8.2") for voice control.
- Keyboard focus on footer, section navigation, list and text links now uses the same soft 3 px ring as buttons and inputs.
- Screen readers and voice control name the account menu button after the signed-in person ("Avery Chen account menu"), and metadata group summaries read as their visible text, meeting WCAG 2.5.3 Label in Name.
- A page that fails to load now shows its error inside the workspace, keeping navigation and the account menu, with a reference and a Try again button; only a failure of the workspace itself shows the full-page error.
- The Hub runs on Node.js 26 LTS (image base `node:26.13.1-bookworm-slim`); building from source needs Node.js 26.13 and npm 11.20.
- Removed the Cloud Build configurations; every deployment runs the images published to GHCR.
- Development scenarios read credentials only from their own `.env.<scenario>.local` file; the shared `.env.api-key.local` and `.env.hub-auth.local` fallbacks and the shell fallback are removed.
- `HUB_AUTH_SESSION_MODE=single-instance` is removed; production sign-in requires `postgres`.
- Every merge to `main` publishes `ghcr.io/molecularfoundrycrucible/crucible-hub:main` and `:sha-<commit>`, and every published image carries a signed GitHub build provenance attestation.
- Agent instructions live only in `AGENTS.md`, which replaces `CLAUDE.md`, `skills/README.md` and the vendored shadcn agent skill, and `npm run docs:check` also verifies heading anchors.
- The Compose guide points to the API bundle's new home in crucible-selfhost and uses its `/api/v4` address; `example.env` names Hub 1.9.0.

## 1.8.2 - 2026-11-18

- Every member of an instrument, viewers included, now sees all of the instrument's datasets on its page by default. A new All or Personal choice in Dataset filters replaces Include instrument access: Personal lists only the datasets reached through the person's own access, not through the instrument, and is kept in the address as `access=personal`. Include public data is offered with Personal. Links with the old `instrumentAccess=true` open as All.

## 1.8.1 - 2026-11-17

- Signing in again to confirm an action keeps Administrator view on, with its original twelve-hour expiry, so an administrator asked to re-authenticate while creating a service account or editing a person is no longer refused with a permission error afterwards. An ordinary sign-in still starts with Administrator view off.

## 1.8.0 - 2026-11-17

- Requires Crucible API 4.0.0 or later; deploy the API first, then the Hub, in the same maintenance window. Pinned the contract to crucible-api `v4.0.0` (`9b84e3f`).
- An instrument's owner, admins and editors can include the datasets they see as instrument members on the instrument page, with Include instrument access in Dataset filters (`instrumentAccess=true` in the address). Without it the page lists only datasets they reach through their own access, as before.
- Instrument Manage lists the instrument's members (its manager plus admins, editors and viewers) and adds, changes and removes them through the instrument member routes of Crucible API 4.0.0; projects can no longer be given access to an instrument. Members see the datasets recorded on the instrument. A dataset's access list shows that access as an Instrument members entry linked to the instrument, and the service-account entry is now labelled Instrument operators.
- Projects and records read their owner from `owner` instead of the deprecated project `lead` and `project_lead_orcid`. Creating a project sends `owner_ref`, transferring ownership sends `new_owner_ref`, and owner filters send `owner_ref` and `owner_is_null`, as Crucible API 4.0.0 names them.
- Pre-release tags such as `v1.8.0-alpha.1` publish only their exact image tag, so they never move the `1.8` tag.
- Graph layouts run one at a time: a layout waiting behind another is dropped when a newer one replaces it, and the six-second limit counts only from when a layout starts, so quick successive changes (expanding, filtering, switching direction) no longer pile up or fall back to the simple arrangement because of time spent waiting.
- The graph re-renders only the resources that change when you hover, inspect, expand or move nodes, which keeps large graphs responsive. If the automatic arrangement fails or times out, resources are laid out in layers around the current one instead of a single row. Keyboard users keep focus on a resource after expanding it and can reach every resource with Tab in large graphs, and the legend explains the expand icons.
- Graph fixes: Reset layout is now Reset graph and also removes expanded resources; dragging a node while the graph rearranges no longer loses newly expanded resources; rearranging after a rename no longer brings back the old name; a slow layout no longer cancels a newer one, and Reset graph no longer restarts the layout worker; opening a resource from fullscreen leaves fullscreen so the inspector is visible; phones get the tighter graph spacing that was meant for them; screen readers hear the graph's real keyboard actions instead of React Flow's default "press delete to remove".
- The graph has a Filters menu at the top left that shows or hides samples, datasets, each kind of lineage (derived from, part of, unspecified) and associations. Filters live in the address (`hide`, alongside `associations`), the legend lists only what is shown and how many resources the filters hide, and the current resource always stays. The top-right controls now group navigation (zoom, fit, center) apart from the view (display options, fullscreen); the display menu no longer repeats Center current resource and names directions Top to bottom and Left to right.
- Service account pages now look like a person's page: the avatar header, Overview and Security tabs, the shared Profile card with name, username, platform role, last activity and Crucible ID, and the shared Security card with the account's API keys (revocable one by one), Rotate key and sign-in history.
- Join requests: on a project you're not a member of, Request to join sends a request with an optional reason, which you can withdraw while it waits. Join requests in the sidebar, with a count of requests awaiting your review, lists Your requests and Needs review in the same table layout as Deletion requests, and each request opens a Review dialog to approve it with a role or reject it, with an optional note. Project Manage shows the project's pending requests.
- People who can edit a dataset can rename its stored files from the file's menu on Overview, and people with delete rights on the dataset (Crucible API 4.0.0's `can_delete_files`) can remove a file from it; the stored copy is cleaned up later. A name already used in the dataset, a file stored outside Crucible, or a dataset with a deletion request each get their own message.
- Each action under Resource management on the Manage tab now says in one sentence what it does, such as reassigning the resource to another primary project or instrument, or transferring its ownership.
- Creating a project makes you its lead; only an administrator in Administrator view can choose someone else, as Crucible API 4.0.0 requires. A refused lead explains that leadership can be transferred from the project's Manage tab afterwards.
- Creating or renaming a project with an ID the server reserves (Crucible API 4.0.0's `project_id_reserved`, for example a Foundry proposal number) says the ID is reserved and that only an administrator in Administrator view can use it.
- The Hub reads which optional features the Crucible API has switched on (`GET /features`, Crucible API 4.0.0) when it loads, and hides what a server has turned off: file uploads, ingestion after upload, starting post-processing, label printing, Sync from proposals, and setting or changing passwords and password setup links. `HUB_UPLOADS_ENABLED` and `HUB_UPLOAD_INGESTION_ENABLED` still switch uploads and ingestion off on the Hub side. An API without the list counts every feature as on. The `degraded` fixture scenario has every optional feature switched off.
- On a Crucible server with uploads switched off, each file in the upload list now says File uploads aren't turned on for this Crucible server.
- The Processing tab of a dataset lists its post-processing runs, refreshing while one is queued or running, and people who can edit the dataset can start a pipeline from Run pipeline. Fixed lists and pages retrying errors that cannot succeed, such as no permission or not found, which delayed the error by several seconds.
- Sign-in now uses the API's standard OAuth routes: `GET /oauth/authorize`, and `POST /oauth/token` and `POST /oauth/revoke` with form-encoded requests, instead of the deprecated `/auth/hub/` routes. Register each provider's `<API>/oauth/callback/<provider>` address with the provider, or keep ORCID's older callback with the API's `ORCID_LEGACY_CALLBACK=true`. The Data and project lists can group by owner while public records are hidden.
- Projects has a Sync from proposals button that adds you to the projects of your Molecular Foundry proposals, found through your linked ORCID, and says which projects it added. A feature switched off on the connected API now reads as not turned on for this server.
- Administrators can disable a person's account from the menu on their Profile card, which signs them out everywhere and stops their sign-in methods and API keys, and enable it again from the Disabled notice on their page. The Users list marks disabled accounts.
- When the connected Crucible API is older and lacks a feature, the Hub now says it isn't available on this server yet instead of a generic error, and logs a warning rather than a server failure. Switching Security tabs keeps the tab in the address (`#sessions`, `#api-keys`, `#history`).
- Grouped the keyboard shortcuts dialog so it lists only what works on the current page, and redesigned the system status popover with flat rows.
- Fixed sign-in failing as expired when the Hub was opened through a different address than its configured callback: the sign-in button now starts on the configured address. Sign-in failure logs now give a specific reason, and `expired-transaction` now means only that the login timed out.
- Fixed sign-in being refused as too many requests on a single-instance Hub after many abandoned sign-ins: expired sign-ins no longer count toward the pending limit.
- The sign-in and sign-in link callbacks now refuse an answer whose `iss` is missing or is not the configured public API URL (RFC 9207). Starting more than five sign-in links in ten minutes now says to wait about ten minutes.
- Public profiles show a person's linked ORCID as a link beside their Crucible ID, marked with the ORCID iD icon once it has been verified by signing in; on My profile and in user administration it appears under Sign-in methods. The administration field formerly labelled Crucible ID / ORCID is now Crucible ID, since the two can differ, and the optional identifier when creating a user is labelled ORCID, because the API assigns a Crucible ID itself.
- Changing a platform role now offers to confirm your sign-in when the API asks for a recent one, the same way issuing API keys does, instead of showing a generic error.
- Confirming your sign-in for a sensitive action now asks the API for the signed-in account and checks that the sign-in really was new; an earlier sign-in is discarded and your session kept. Sign-in errors returned by the API now show a specific page, for example when sign-in is temporarily unavailable.
- The sign-in page offers the sign-in methods the API lists, one button each when there are several, and shows the ORCID iD mark and ORCID links only for ORCID. Without a list it shows a plain Sign in button, and the sign-in-again prompt now reads Sign in again.
- My profile has a Sign-in methods section that lists each way you sign in with its verified state and last use, adds another one from the Add sign-in method menu after you sign in with it and confirm, and removes one from its menu after a warning. Your only sign-in method can't be removed. Administrators see the same list on a person's page and can remove a login there, never the person's last, which ends that person's Hub sessions; only the person can add one.
- My profile now has one Security card for Sign-in methods and API keys, both as tables. `/account/security#api-keys` links straight to the API keys section. A Sessions section lists where you are signed in (the Hub, the command line, devices you approved) with sign-in, last use and expiry; you can sign out of one, or everywhere else, and signing out this browser uses the normal sign-out. Administrators see a person's sessions and can sign them out of one or everywhere. You can have several API keys: create one with a name and an expiry of up to a year, see it once, and rename or revoke each key from its menu; an Active and Inactive switch shows revoked and expired keys. This replaces Regenerate key. On a person's page, administrators see the same card and can revoke a key, which replaces Provision, Rotate, and Revoke API key. The Users list drops its API key column, which can't describe several keys. When an action needs a recent sign-in, the Hub now opens the sign-in window itself and finishes the action once you have signed in; if the browser blocks the window, the Sign in again button does the same. A verified sign-in method shows a check icon instead of a Verified badge, and the only sign-in method's Remove item no longer repeats why it is unavailable.
- Fixed the collapsed navigation cutting off the Administrator view outline when the item below it is selected, and clipping the selected item's right edge by a pixel.
- My profile and a person's page show Last active again, in the profile and Identity cards.
- Swiping left or right on an enlarged dataset thumbnail steps to the next or previous one.
- Navigation items have a little space between them, so a selected or highlighted item no longer touches its neighbours.
- Fixed a React warning in development ("called use() to suspend ... but did not call use() when it finished") when opening lazily loaded dialogs and editors: they now load with `React.lazy` instead of the router's route-component loader.
- Fixed signing in again leaving the previous session open on the API until it expired: when a sign-in replaces this browser's Hub session, the Hub now revokes the old one, so it no longer piles up under Sessions.
- Administrators see accounts waiting for approval above the Users list, with a count on the Users link, and can approve them or reject them after a confirmation, there or on the person's page.
- Clicking a dataset thumbnail opens it in a larger view, with Previous and Next (or the arrow keys) to step through the dataset's other thumbnails.
- Passwords: when the API offers them, Add sign-in method includes Password, which sets a first password and names the username you sign in with. A Password row then lets you change it (asking for your current one and signing out your other sessions) or remove it while you have another way to sign in. Too short, too common or personal passwords, a wrong current password, and passwords being turned off on the server each get a plain message. Password never appears as a provider to link.
- Redesigned My profile and person pages: one header with the avatar, name, and username, and Overview and Security tabs below it, like project and instrument pages. Overview holds the Profile card, with name, username, email, and Crucible ID, and Account access; Security holds Sign-in methods, Sessions, API keys, and Sign-in history as tabs with counts. `/account/security#api-keys` opens the API keys tab, and the old `/account#api-keys` link still gets there. Administrators see a person's Profile and Projects under Overview and their Security tab beside it. Not verified sits beside the email, unavailable capabilities show a muted dash instead of an error mark, and a person without a platform role reads No platform role. On a phone the fields stack in one column so emails and IDs no longer break mid-word. Sign-in history shows the five most recent events, with Show all for the rest.
- The Security card has a Sign-in history section: your own on My profile, and a person's on their page for administrators. It lists sign-ins and failed sign-ins, password, sign-in method and API key changes, approvals, and role changes, newest first, with the provider, the app, and a link to whoever else made the change.
- Administrators can create a one-time password setup or reset link on a person's page, shown once with its expiry to pass on privately, and remove a person's password, which ends their sessions.
- The sign-in page links to the API's registration page while registration is open, and accounts waiting for approval show how the person signs in.
- Emails read Not verified on My profile, a person's page, and accounts waiting for approval, since Crucible verifies no email yet.
- `HUB_AUTH_CALLBACK_URI` and `HUB_AUTH_PUBLIC_API_URL` may now be plain HTTP in production when their host is `localhost`, `127.0.0.1`, or `[::1]`, for a trial of the Compose bundle on one machine at `http://localhost:8080`; any other host still needs HTTPS. The self-hosting guide describes that trial, passwords (on by default in the API's bundle), and ORCID through the bundle's `compose.orcid.yaml`.
- The dataset ingestion history asks the API by `dataset_mfid` instead of the deprecated `dataset_id`.
- The Hub now refuses to start when a secret setting (`HUB_AUTH_CLIENT_SECRET`, `HUB_SESSION_KEYS`, `HUB_SESSION_DATABASE_URL`, `HUB_SESSION_DATABASE_PASSWORD`, `CRUCIBLE_API_KEY`) is given more than one way among `NAME_FILE`, `/run/secrets/NAME`, and `NAME`, matching the Crucible API, instead of silently preferring the file. Remove the extra copy before upgrading. `scripts/migrate-session-store.mjs` now reads its database URL and password the same way, and `scripts/secret-settings.mjs` holds the shared reader in the image.
- Resolved `glob` 14 for the Cloud SQL connector's dependencies, which fixes advisories for `glob` and `minimatch` on the server; development-only advisories for ESLint's `minimatch` and the shadcn CLI's `deepmerge` have no compatible fix yet.
- Approving or rejecting a waiting account, and saving another administrator's profile, now ask for a recent sign-in with the same Sign in again prompt as other account actions, instead of an error with a reference.

## 1.7.3 - 2026-11-04

- Edit and Done buttons now expose names that include their visible word, such as "Edit members" and "Done editing members", for screen readers and voice control.
- Warnings now use the brand orange, selected groups in grouped lists show the same marker as the sidebar, and segmented controls have a clearer track and selected edge in the dark theme.
- Records opened outside a list now get Previous and Next by default (same project and measurement or sample type, oldest first), changeable in Preferences or from the Browse nearby dialog, and Preferences is split into General, Browsing, and History tabs with shorter supporting text.
- Fixed re-confirming a sign-in for a sensitive action silently switching accounts: if a different account returns, the Hub now keeps your session, discards the new sign-in, and says so.
- Pinned the API contract from the crucible-api v3.3.0 release asset, which corrects its version and marks the legacy upload routes deprecated, and added `npm run api:fetch -- vX.Y.Z` to pin future releases the same way.

## 1.7.2 - 2026-10-30

- Allowed uploading empty files, and replacing a file with empty content, through the signed multipart upload (Crucible API 3.3.0); the Hub now pins the API 3.3.0 contract and needs API 3.3.0 or later.
- Rewrote the README around running your own Hub: the published image, its requirements, and the self-hosting guide.
- Removed unused components, hooks, and exports, and added a `knip` check to `npm run validate` so unused code is caught.
- Manual pilot builds no longer offer a deploy option; they build, push, and print the digest like release builds.
- Release tags now only build and push the pilot image and print its digest; the pilot deploys from a separate deployment repository.
- Moved the pilot operations runbook to the deployment repository; `docs/cloud-run-pilot.md` now covers release builds, published images, post-deployment checks, and response compression for any deployment.

## 1.7.1 - 2026-10-27

- Updated `qs` for a denial-of-service advisory, and development tooling (`undici`, `fast-uri`, `body-parser`, and the shadcn CLI) for advisories that did not reach the deployed server.
- Published each release as a multi-architecture image, `ghcr.io/molecularfoundrycrucible/crucible-hub:<version>`, labelled with the oldest Crucible API release it works with (currently 3.2.0) and the API revision it was built against, for self-hosted deployments.
- Instrument previews show how many datasets the instrument has and the people and projects with a role on it, and call its owner Manager as the rest of the Hub does.
- Project previews load in one request fewer, reading the project and its members together.
- Removed the temporary sign-in log of `X-Forwarded-For` entry counts used to confirm the pilot proxy chain.

## 1.7.0 - 2026-10-27

- Added self-hosting with Docker Compose: `deploy/compose` runs the Hub with its own session database next to a self-hosted Crucible API, on the same machine or a separate one.
- Accepted a plain `HUB_SESSION_DATABASE_URL` for Postgres sessions in production, filled in from `HUB_SESSION_DATABASE_PASSWORD` when the URL names no password.
- Read secret settings from `NAME_FILE`, then `/run/secrets/NAME`, then `NAME`, as the Crucible API does.
- Added `HUB_API_ALLOW_HTTP` to allow a plain-HTTP `CRUCIBLE_API_BASE_URL` to a container name or private address on a private container network; public names and addresses stay HTTPS-only.
- Added `HUB_TRUSTED_PROXY_HOPS` (default 1) to choose which `X-Forwarded-For` entry the sign-in rate limit trusts; it previously trusted the leftmost entry, which a client can forge. Deployments behind two proxies set it to 2.
- `/hub/health` reports the session database and returns 503 when Postgres sessions are unreachable.
- The image includes `scripts/setup-session-store.mjs`, which creates the session roles and schema and applies migrations.
- Deprecated `HUB_AUTH_SESSION_MODE=single-instance`; it logs a warning and will be removed in the next major release.

## 1.6.7 - 2026-10-26

- Linked projects and people show their hover card everywhere they are referenced, including People, Operators, and access lists; the card copies the MFID or Crucible ID, and project and instrument cards offer Preview to open them in the side panel.
- Project previews show how many samples and datasets the project holds and its members with their roles.
- The preview panel ends with Open, Print, and Delete, and resource pages put Copy beside the MFID and a labelled Print under the QR code.
- Reworked directory pages: titles now read Samples and Datasets, Projects, Instruments, and Search without a rule beneath them, Filters and the active filter pills sit on the left of every collection toolbar with Group by and Refresh on the right, and the toolbar sits the same distance from the list everywhere.
- Kept only the record name bold in data tables; linked projects and people in other columns now use regular text.
- Trimmed descriptions that repeated their titles or buttons, dropped "still available" reassurances from error messages, replaced jargon with plain wording, and merged the Danger zone into Resource management.

## 1.6.6 - 2026-10-26

- Redesigned the Filters panel on Data, Projects, Instruments, and Search: one column of sections, searchable value pickers whose counts follow your changes, a Created date slider with typed dates for exact days, an Apply button that shows how many results you will get, Reset for unapplied changes, and sorting only from the table.
- Defined responsive behavior once: compact, medium, expanded, and wide windows, with an icon rail and a modal preview on medium windows and page content that adapts to the space it actually has; the top bar, page titles, and margins now change together and stay steady while resizing.
- Gave every directory the shared toolbar with Refresh, let Projects and Instruments sort from the list on phones, and showed cut-off names and icon-only actions in the Hub tooltip.
- Fixed Deletion history and deletion requests failing to load when they include a deleted project or instrument, and pages redrawing themselves after a full load, including with Administrator view on.
- Kept the Project and Manager pickers' selection while typing, and made every form text field show and announce its errors the same way.
- Improved phone use: dimmed the preview under dialogs, offered search types as a select, kept page header actions beside the title, and showed the QR scanner's camera error in place of the viewfinder.
- Smaller fixes: statuses in sentence case, full breadcrumb names on keyboard focus, a Theme menu sized to its options, a shorter Admin on label, a warning-colored dot for pending deletion requests in the icon rail, and a rarer Welcome to the Crux greeting.

## 1.6.5 - 2026-10-23

- Improved touch and phone use: no sideways sidebar scroll, the preview stays open and keeps its own scrolling under a finger, menus and dialogs stay on screen and close when pressing outside, toasts can be swiped away, and sidebar create actions give way to the Create menu.
- Laid out pages by the width left beside the sidebar and preview pane, shortening page actions to icons when space is tight and truncating long breadcrumbs evenly.
- Moved the QR scanner into the search field with a larger square viewfinder framed in Crucible orange.
- Aligned controls with the design system: matching panel toggles, the segmented control for Samples and Datasets on project pages, and shared styles for keyboard keys, disclosures, statuses, identifier fields, and the sidebar count.
- Set Noto Sans Mono as the Hub's monospace font.

## 1.6.4 - 2026-10-22

- Made the resource preview a steady pane on wide screens that keeps the last preview across pages without shifting the layout, and slides away with the content when hidden from the top bar.
- Showed who has access to a sample, dataset, or instrument, and which service accounts operate an instrument, to everyone with a role on it; only people who can manage access see the change controls.
- Added People to instrument Overview and gave project and instrument Overview the same layout, with Identity and People beside Summary and metadata.
- Used the pointer cursor on every clickable control, including search results and selects.
- Updated to the Crucible API contract at `8f6d7be`, which lets people with a role on a resource read its access list and an instrument's operators.

## 1.6.3 - 2026-10-22

- Made the Hub's motion consistent: menus, dialogs, sheets, tooltips, and notifications share short timings, finish closing with their content in place, appear above the dialog they open from, and drop movement under reduced motion. Switching Administrator view now responds at once without reloading or flickering.
- Kept current results on screen while filters, sorting, and searches load, and delayed loading indicators so fast responses no longer flash.
- Fixed Show all lists not animating, collapsing a list in the inspector scrolling the page, Save enabling after whitespace-only edits, the upload area jumping during uploads, and copy buttons staying on Copied.
- Removed the never-deployed Redis session store (`HUB_AUTH_SESSION_MODE=redis` and `HUB_SESSION_REDIS_URL`); Postgres is the only shared session store.

## 1.6.2 - 2026-10-21

- Restored the `no-referrer` policy on the sign-in callback and other routes that set their own, which the site-wide `same-origin` header had been overriding.
- Fixed a page error on Home when one recent data source failed to load, where the browser replaced the server-rendered list with a loading state.
- Updated dependencies within their current major versions, including React 19.3, Base UI 1.9, TanStack Query 5.104, Zod 4.6, Playwright 1.64, ESLint 10.12, and Vitest 4.1.12, which fixes a code-injection advisory in its test runner.
- Licensed Crucible Hub under the BSD 3-Clause License, added a security policy for private vulnerability reports, and removed internal deployment details, personal data, and outdated internal reviews from the repository.

## 1.6.1 - 2026-10-21

- Restyled role badges as three neutral levels instead of one color per role, so roles no longer look like statuses (Contributor read like Valid, Owner like a warning): a filled badge for Owner and Admin, with a crown on Owner, Lead, and Manager, an outline for Editor, Contributor, and Support, and a muted outline for Viewer and None.
- Sized the project, instrument, and MFID icons on secondary lines (Recently viewed, Recently added, search results, and resource lists) at 14 px to match their 12 px text, keeping 16 px beside names, with both sizes defined once as design tokens.
- Added an API key column (Valid, Invalid, or No key) to the Users and Service accounts administration lists, read from the list itself without extra requests. Narrowed the API key and Last active columns there so account names get more room, and shortened the activity label Within the last hour to Last hour everywhere.
- Loaded a person's profile and their administration details at the same time for administrators, instead of one after the other.
- Showed the instrument identifier with an instrument icon under instruments in Home's Recently viewed, and the project slug with the project icon instead of the plain text added in 1.6.0, using the identifier the Crucible API now returns with recently viewed items.
- Updated to the Crucible API contract at `c51a5a6`, which returns people search results as `{ limit, items }`.

## 1.6.0 - 2026-10-21

- Accepted people search results from the Crucible API either as a list or as the upcoming paginated `{ limit, items }` response, so the API can switch shapes without breaking search or person pickers.
- Kept the MFID QR code in the top-right corner of the Identity card on most phones, shrinking it slightly where needed so the MFID stays on one line, and stacked it below the fields only on the narrowest screens.
- Rendered the theme, sidebar state, and local dates and times on the server, so pages no longer flash the default theme, an expanded sidebar, or UTC times while loading. Theme and sidebar choices now live in cookies; existing choices carry over.
- Widened the search results dropdown on phones to the full screen width (it previously matched the narrow search field and truncated every result), lined it up with the search field on all screens, widened it on desktop so long titles fit, and fixed View all results collapsing to a single letter on phones.
- Added a Filters button to the search page with Include public data, Project, and Ownership filters, showing only the filters each resource type tab supports, and removed the Include public data button that appeared next to results whenever no samples or datasets matched. The button now only appears when a search finds nothing.
- Showed the project slug and instrument identifier under project and instrument search results, in the search page and the top-bar search, instead of the organization or instrument type, and showed project slugs in Home's Recently viewed as plain text like Your projects.
- Kept the Home greeting stable while the page loads instead of switching from the generic text.
- Fixed a page error on Home and Data in API mode where the browser rendered without your saved preferences and replaced the server-rendered lists.

## 1.5.2 - 2026-10-20

- Hid samples and datasets you can see only because they are public from Data, project and instrument data, group counts, Home, and search. An "Include public data" filter (a **Public** pill when on) brings them back, a Preferences setting chooses whether lists start with it on, empty searches and lists offer it, and direct links keep opening public records. Administrator view always shows everything.

## 1.5.1 - 2026-10-20

- Showed Request deletion on samples and datasets only to people the API allows to request it (contributor or above), instead of to every viewer including public visitors, while still showing an existing request's status.
- Enlarged the Copy and Print buttons under the MFID QR code to the standard icon button size.
- Drew the active Browse nearby sequence (Previous, sequence, Next) as one bordered button group.

## 1.5.0 - 2026-10-20

- Updated TanStack Start to 1.169.3 and Vite to 8.3.4 to fix a critical reflected XSS advisory in the Start server and a high-severity advisory in Vite's editor launcher.
- Fixed a page error when opening a project or data link with Created date filters on a first visit, which made the page re-render its data, and served the browser icon as a file again.
- Showed access-denied and other load errors right away instead of requesting the data a second time when the page opens, and removed the filter note and the Try again button from the project data access-denied message.
- Added scientific metadata editing to project and instrument overviews, using the same Fields and JSON editor, JSON upload, and merge or replace rules as samples and datasets.
- Fixed datasets on an instrument page opening their full page instead of the preview panel, matching project and Data pages.
- Labeled every card edit button just Edit (screen readers still hear what it edits) and removed the descriptive lines under Direct access, Direct members, and Operators.
- Refreshed the Hub's colors and buttons: primary actions use Crucible dark blue (light blue in dark mode), neutrals carry a cool tint, buttons follow three tiers (solid primary, outline secondary, plain tertiary for Edit, Refresh, copy, print, and row actions), and the top-bar Create menu no longer competes with each page's own primary action.
- Removed the decorative colored bars on the sign-in card, the resource preview, and graph nodes, and the glow behind the sign-in card; orange now only marks the current location and selection.
- Rebuilt color tokens as a palette plus semantic roles in both themes, disabled Tailwind's default colors, and split the design system docs into a quick reference and a detailed reference with a matching fixture page.
- Added Print next to Copy under the MFID QR code and in the enlarged QR code on sample, dataset, project, and instrument pages, listing reachable label printers, prefilling the resource name, and remembering the last printer used.
- Kept first and last names from being cleared once set on profiles, user administration, and service accounts, matching the API's rejection of empty names.
- Let project editors and admins change and remove members up to their own role, following per-member permissions from the API instead of owner-only removal.
- Unified the card layout of all directory and collection tables with the action beside the title, sized the dataset files and processing tables from their own width instead of the window, fixed file sizes and sample types disappearing at some widths, named every table for screen readers, and fixed the project data toolbar overflowing on phones.
- Showed optional table columns such as Created, Type, Role, and Owner as soon as each fits, with separate cutoffs per table layout, instead of hiding them until the widest layout fit.
- Fixed sample type and measurement disappearing from data tables at widths where neither the Type column nor the line under the name showed.
- Showed instruments you manage (owner, admin, or editor) in Home's Your instruments, and split the Instruments Management filter into Owned by me and Managed by me.
- Replaced the scientific metadata JSON text box with a CodeMirror editor that highlights syntax, marks errors at their line and column, flags duplicate keys, and offers a Format button, loading only when the JSON editor opens.
- Shortened card save buttons to Save and removed redundant helper text from the scientific metadata and timestamp editors.
- Edited scientific metadata with the same Fields and JSON editor and JSON upload (merge or replace) used when creating samples and datasets, opening records with more than 30 fields, nested values, or type-sensitive values in JSON.
- Made resource edit controls consistent with labeled Edit and Done buttons and outline add actions, showed access add and publish actions only while editing, removed the duplicate Graph button from Relationships, and grouped ownership transfer and deletion under a Danger zone.
- Renamed the API credential card to Security, kept its field layout when no key exists or its status cannot load, and moved account Last active into it on My profile, user administration, and service account pages.

## 1.4.0 - 2026-10-19

- Docked the resource preview beside the content on wide screens (1440px and up) instead of covering the table, kept it open until closed there, strengthened its edge shadow when it overlays narrower layouts, and highlighted the previewed row.
- Gave primary table columns such as Name and Account more width than secondary text columns, capped secondary columns on wide screens, and standardized column widths by content type.
- Switched tables to cards based on the space each table actually has instead of the window width, so names and IDs no longer collapse or overlap next to the sidebar, added a Sort by control to card layouts (including Users, Service accounts, and Deletion requests), and showed full long project IDs and Crucible IDs on hover.
- Applied Created and Active since date filters to the viewer's local calendar day instead of the UTC day, read offset-free API timestamps as UTC, and showed activity time tooltips in local time.
- Extended Hub sign-in sessions to 7 days idle and 30 days absolute with a persistent session cookie, so closing the browser or switching devices no longer signs people out early, and returned administrator mode to standard access 12 hours after it is turned on.

## 1.3.3 - 2026-10-16

- Added default sort field and direction preferences for Data, Projects, and Instruments.
- Added right-aligned filter sheets, removable filter pills, and refresh actions to Projects (role or lead affiliation, active-since date, and sort order) and Instruments (lifecycle status, management scope, manager, instrument type, location, manufacturer, and sort order), and stopped search parameters from leaking across sidebar and workspace tab navigation.
- Aligned the right-side resource inspector with canonical detail cards (Back navigation, resource-colored top accent bar, abbreviated owner names, icon-paired context fields with record, creation, and update timestamps, and bounded file lists), refined the resource Graph tab (taller recessed canvas, accented node cards, thicker connectors, two-tap mobile selection, and no duplicate bottom table), and unified the Crucible Foundry resource palette, entity icon wells, group-by headers, filter pills, visibility badges, and Crucible brand icons across the workspace.
- Aligned the Crucible ID column in Service accounts administration with the Users directory.

## 1.3.2 - 2026-10-15

- Added last-active timestamps, activity filtering, and sorting to Service accounts administration.
- Redesigned the resource Graph tab with horizontal node cards, dataset thumbnails, perimeter association routing, and table-canvas sync.
- Added side-by-side dataset thumbnail previews with arrow navigation to the right-side resource inspector.
- Fixed the sticky header clipping the left sidebar hover rail along the top row.
- Streamlined releases and Cloud Build image builds with an Artifact Registry dependency cache and `npm run release`.

## 1.3.1 - 2026-10-15

- Added searchable autocomplete dropdowns for sample type and dataset measurement, session, and data format fields.
- Supported Ctrl/Cmd-clicking resource rows to open the full page directly instead of the side preview.
- Standardized destructive buttons, icon sizing, and theme-aware footer brand marks.

## 1.3.0 - 2026-10-15

- Added self-service API key regeneration on My profile with step-up ORCID re-authentication when required.
- Added last-active timestamps and sorting across Projects, Instruments, Home, Users administration, and API key cards.
- Added a scientific metadata card to sample and dataset creation with field, JSON, and file-upload entry modes.
- Ranked sample type and dataset measurement suggestions by usage within the selected project.
- Rejected unsupported characters such as NUL in metadata before saving and surfaced field-specific API errors.
- Deferred loading the Add relationship resource list until the search field is focused.
- Shortened creation submit labels to Create (Register for instruments).
- Refreshed footer API status every minute while visible without extending idle session activity.
- Fixed creation retries dropping entered relationships after initial record creation.
- Fixed the default grouping preference not applying to project and instrument dataset views.

## 1.2.1 - 2026-10-14

- Fixed preference saves failing when the API returns weak ETags (`W/"..."`).
- Made toast titles and messages selectable for copying error references.

## 1.2.0 - 2026-10-14

- Persisted recently viewed resources on the Crucible account across devices, with Preferences controls to pause or clear history.
- Split sample and dataset creation into a two-column layout separating details from relationships and files.
- Added the community Discord link and GitHub Issues icon to the footer and removed the duplicate sidebar Preferences link.

## 1.1.0 - 2026-10-14

- Required the Administrator view switch for all administrative pages, profile panels, and elevated server calls.
- Added an account-synced Preferences page for theme, default Data view, default groupings, and Home scope.
- Added a shared Postgres session store (`HUB_AUTH_SESSION_MODE=postgres`) so deployments and restarts preserve sessions.
- Displayed the release version in the deployed footer and the version plus short commit in the system status popover.

## 1.0.1 - 2026-10-14

- Accelerated uploads under 512 MiB using API-selected part sizes and a rolling concurrency pool.
- Automated Cloud Build release builds and Cloud Run digest deployments from `vX.Y.Z` tags.
- Improved narrow-viewport layouts across tables, headers, scalar field grids, and touch gestures on the resource graph.

## 1.0.0 - 2026-10-13

First versioned release, activating the production pilot at `https://crucible.lbl.gov/hub/` against Crucible API 3.1.0.

- Added API-owned ORCID sign-in, server-side sessions, rate-limit-tolerant token refresh, and step-up re-authentication for credential operations.
- Added global, project-scoped, and instrument-scoped Sample and Dataset collections with cursor pagination, server sorting, faceting, and `Group by` browsing.
- Added canonical Sample, Dataset, Project, and Instrument workspaces with in-place Summary editing, type-preserving Scientific metadata editing, and QR code MFIDs.
- Added direct-to-storage multipart dataset file uploads with streaming checksums, file replacement, inline browser file opening, and on-demand downloads.
- Added a dataset Processing tab with file ingestion status, request history, and multi-file ingestion requests.
- Added interactive React Flow and ELK resource relationship graphs with directional node expansion, keyboard inspection, and an accessible relationships table.
- Added a non-modal right-side resource inspector with preview history, sibling sequence navigation, and quick actions.
- Added global and project-scoped application-bar search and local camera-based MFID QR scanning.
- Added resource creation workflows for projects, instruments, samples, and datasets with partial-failure stage recovery.
- Added access and lifecycle management across projects, instruments, samples, and datasets, including staged multi-member grants, batch removal, ownership transfer, and empty-resource deletion.
- Added reviewed deletion-request submission, history, and bulk approval or rejection queues.
- Added platform administration for users and service accounts, including account creation, platform-role management, and API key provisioning, rotation, and revocation.
- Added brotli and gzip static asset pre-compression, `vendor` and `shared` bundle splitting, lazy route chunks, and a footer system readiness popover.
