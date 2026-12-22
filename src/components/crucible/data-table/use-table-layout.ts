import { useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"

import { useOptionalWorkspaceScope } from "@/components/crucible/workspace-provider"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import { identityScope } from "@/data/crucible/query-keys"
import { useAccountPreferences } from "@/hooks/use-account-preferences"

import type { DataTableColumnLayout } from "./columns"
import { resolveLayout, savedLayout } from "./layout"
import type { ResolvedColumn } from "./layout"

export function useTableLayout<TColumn extends DataTableColumnLayout>(
  tableId: string,
  columns: readonly TColumn[]
) {
  const { preferences, update } = useAccountPreferences()
  const queryClient = useQueryClient()
  const workspaceScope = useOptionalWorkspaceScope()
  const saved = preferences.hub?.tables?.[tableId]

  const resolved = useMemo(
    () => resolveLayout(columns, saved),
    [columns, saved]
  )

  const save = (
    updater: (
      current: ResolvedColumn<TColumn>[]
    ) => readonly ResolvedColumn<TColumn>[] | null,
    overflow?: number
  ) => {
    const queryKey = accountPreferencesQueryOptions(
      workspaceScope ?? identityScope("anonymous", "anonymous", "normal")
    ).queryKey
    const document = queryClient.getQueryData(queryKey)
    const stored = document?.preferences.hub?.tables?.[tableId]
    const current = resolveLayout(columns, stored)
    const next = updater(current)
    const layout = next
      ? savedLayout(columns, next, overflow ?? stored?.overflow)
      : null
    update({ hub: { tables: { [tableId]: layout } } })
  }

  return {
    columns: resolved,
    customized: saved !== undefined,
    overflow: saved?.overflow,
    save,
  }
}
