import type { SortDirection } from "./collection-query"
import type { FacetChoice, FacetFieldTable } from "./facet-fields"
import {
  facetChoicesFromSearch,
  facetSearchFromChoices,
} from "./facet-filter-search"
import type { FacetSelection } from "./facets"

/** A chip label: up to two values by name, then a count. */
export function facetChoiceSummary(
  label: string,
  choice: FacetChoice | undefined,
  valueLabel: (value: string) => string = (value) => value || "Empty value",
  unsetLabel = "Unspecified"
) {
  if (!choice) return undefined
  const names = [
    ...(choice.unset ? [unsetLabel] : []),
    ...choice.values.map(valueLabel),
  ]
  if (names.length === 0) return undefined
  return names.length <= 2
    ? `${label}: ${names.join(", ")}`
    : `${label}: ${names.length} selected`
}

/** The single-value picker's view of a choice. */
export function facetChoiceSelection(
  choice: FacetChoice | undefined
): FacetSelection {
  if (choice?.unset) return { kind: "null" }
  const value = choice?.values[0]
  return value === undefined ? { kind: "all" } : { kind: "value", value }
}

export function selectionFacetChoice(
  selection: FacetSelection
): FacetChoice | undefined {
  if (selection.kind === "value") {
    return { unset: false, values: [selection.value] }
  }
  return selection.kind === "null" ? { unset: true, values: [] } : undefined
}

export function facetSearchChoice<TTable extends FacetFieldTable>(
  table: TTable,
  search: Readonly<Record<string, unknown>>,
  key: keyof TTable & string
) {
  return facetChoicesFromSearch(table, search)[key]
}

/** URL-shaped filters with one field's choice replaced. */
export function setFacetSearchChoice<
  TTable extends FacetFieldTable,
  TSearch extends Readonly<Record<string, unknown>>,
>(
  table: TTable,
  search: TSearch,
  key: keyof TTable & string,
  choice: FacetChoice | undefined
): TSearch {
  const choices = { ...facetChoicesFromSearch(table, search), [key]: choice }
  return { ...search, ...facetSearchFromChoices(table, choices) }
}

function sortLabel(sort: string) {
  if (sort === "activity") return "Last activity"
  if (sort === "created") return "Created"
  if (sort === "updated") return "Updated"
  return "Name"
}

export function defaultOrderLabel(ordering: {
  direction: SortDirection
  sort: string
}) {
  if (ordering.sort === "created" && ordering.direction === "desc") {
    return "Default (newest created)"
  }
  return `Default (${sortLabel(ordering.sort).toLowerCase()} ${
    ordering.direction === "asc" ? "ascending" : "descending"
  })`
}

export function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`
}
