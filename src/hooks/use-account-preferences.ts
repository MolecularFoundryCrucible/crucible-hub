import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { notifyError } from "@/components/crucible/notifications"
import { useOptionalWorkspaceScope } from "@/components/crucible/workspace-provider"
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import { applyMergePatch } from "@/data/crucible/preferences"
import type {
  AccountPreferences,
  AccountPreferencesDocument,
  AccountPreferencesPatch,
} from "@/data/crucible/preferences"
import { updateAccountPreferences } from "@/data/crucible/preferences.functions"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import { identityScope } from "@/data/crucible/query-keys"
import { hubErrorMessage, unwrapHubResult } from "@/data/crucible/result"

const noPreferences: AccountPreferences = {}

type PreferenceUpdate = {
  patch: AccountPreferencesPatch
  previous: AccountPreferencesDocument | undefined
}

export function useAccountPreferences() {
  const workspaceScope = useOptionalWorkspaceScope()
  const enabled = Boolean(workspaceScope)
  const scope =
    workspaceScope ?? identityScope("anonymous", "anonymous", "normal")
  const queryClient = useQueryClient()
  const options = accountPreferencesQueryOptions(scope)
  const query = useQuery({ ...options, enabled })

  const mutation = useMutation({
    scope: { id: "account-preferences" },
    mutationFn: async ({ patch }: PreferenceUpdate) => {
      const current = await queryClient.ensureQueryData(options)
      return unwrapHubResult(
        await updateAccountPreferences({
          data: {
            etag: current.etag,
            patch,
            scenario: fixtureScenarioFromScope(scope),
          },
        })
      )
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: options.queryKey })
    },
    onError: (error, { previous }) => {
      if (previous) {
        queryClient.setQueryData(options.queryKey, (current) => ({
          ...(current ?? previous),
          preferences: previous.preferences,
        }))
      }
      // A failed change queued earlier may be part of that snapshot.
      void queryClient.invalidateQueries({ queryKey: options.queryKey })
      // eslint-disable-next-line no-restricted-syntax -- preferences save in the background from many controls
      notifyError(
        "Preference not saved",
        hubErrorMessage(error, "Crucible could not save your preference.")
      )
    },
    onSuccess: (update) => {
      const queued =
        queryClient.isMutating({
          predicate: (pending) =>
            pending.options.scope?.id === "account-preferences",
        }) > 1
      queryClient.setQueryData(options.queryKey, (current) =>
        queued && current
          ? { ...update.document, preferences: current.preferences }
          : update.document
      )
    },
  })

  return {
    enabled,
    error: query.error,
    loaded: query.isSuccess,
    preferences: query.data?.preferences ?? noPreferences,
    saving: mutation.isPending,
    update: (patch: AccountPreferencesPatch) => {
      if (!enabled) return
      const previous = queryClient.getQueryData(options.queryKey)
      if (previous) {
        queryClient.setQueryData(options.queryKey, {
          ...previous,
          preferences: applyMergePatch(
            previous.preferences,
            patch
          ) as AccountPreferences,
        } satisfies AccountPreferencesDocument)
      }
      mutation.mutate({ patch, previous })
    },
    updatedAt: query.data?.updatedAt ?? null,
  }
}
