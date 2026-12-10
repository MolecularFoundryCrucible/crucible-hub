import type { QueryClient } from "@tanstack/react-query"

import type { AccountPreferences } from "@/data/crucible/preferences"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import type { IdentityScope } from "@/data/crucible/query-keys"

import { useAccountPreferences } from "@/hooks/use-account-preferences"

export type DataGroupBy = NonNullable<
  NonNullable<AccountPreferences["hub"]>["data_group_by"]
>

export type DefaultSort = NonNullable<
  NonNullable<AccountPreferences["hub"]>["default_sort"]
>

export async function loadDataGroupBy(
  queryClient: QueryClient,
  scope: IdentityScope
): Promise<DataGroupBy | undefined> {
  const document = await queryClient
    .ensureQueryData(accountPreferencesQueryOptions(scope))
    .catch(() => undefined)
  return document?.preferences.hub?.data_group_by
}

export function useDataGroupBy(loaded: DataGroupBy | undefined) {
  const { loaded: preferencesLoaded, preferences } = useAccountPreferences()
  return preferencesLoaded ? preferences.hub?.data_group_by : loaded
}

export async function loadDefaultRecordKind(
  queryClient: QueryClient,
  scope: IdentityScope
): Promise<AccountPreferences["default_record_kind"]> {
  const document = await queryClient
    .ensureQueryData(accountPreferencesQueryOptions(scope))
    .catch(() => undefined)
  return document?.preferences.default_record_kind
}

export async function loadDefaultSort(
  queryClient: QueryClient,
  scope: IdentityScope
): Promise<DefaultSort | undefined> {
  const document = await queryClient
    .ensureQueryData(accountPreferencesQueryOptions(scope))
    .catch(() => undefined)
  return document?.preferences.hub?.default_sort
}

export function useDefaultSort(loaded: DefaultSort | undefined) {
  const { loaded: preferencesLoaded, preferences } = useAccountPreferences()
  return preferencesLoaded ? preferences.hub?.default_sort : loaded
}
