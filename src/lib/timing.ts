/**
 * Interaction timings used in script, in milliseconds. Durations and delays
 * that CSS also uses are `--motion-*` tokens in src/styles.css.
 */

/** Hover time before a tooltip opens; keyboard focus opens it at once. */
export const tooltipDelayMs = 500
/** After a tooltip closes, the next one opens at once within this time. */
export const tooltipWarmupMs = 400
/** Typing pause before a search or a filter count request. */
export const searchDebounceMs = 250
/** Typing pause before checking whether a name is taken. */
export const availabilityCheckDebounceMs = 400
/** Typing pause before the JSON editor validates. */
export const editorValidationDelayMs = 300
/** How long a copy confirmation stays. */
export const copyFeedbackMs = 2_000
/** How long a toast stays. */
export const toastDurationMs = 5_000
/** Time allowed for the second key of a G shortcut sequence. */
export const shortcutSequenceTimeoutMs = 1_000
/** How long the graph's touch gesture hint stays. */
export const touchHintMs = 1_800
/** Longest a column change may wait for its layout to commit before its view transition runs, or a dropped column settles, anyway. */
export const layoutCommitTimeoutMs = 500
/** Minimum time between upload progress updates. */
export const uploadProgressIntervalMs = 250
/** Minimum time between recorded views of the same resource. */
export const recentViewRecordIntervalMs = 60_000
/** Longest a graph layout may run before it is abandoned. */
export const graphLayoutTimeoutMs = 6_000
/** How often the sign-in popup is checked for closing. */
export const reauthenticationPollMs = 250
/** How long the account page waits for a sign-in method added in a popup, the API's link lifetime. */
export const accountLinkWaitMs = 10 * 60_000
/** How long the sign-in popup must stay closed to count as cancelled. */
export const reauthenticationClosedGraceMs = 500
