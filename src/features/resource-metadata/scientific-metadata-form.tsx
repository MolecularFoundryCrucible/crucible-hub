import { useState } from "react"
import type { ReactNode } from "react"
import { useStore } from "@tanstack/react-form"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { EditableCardActions } from "@/components/crucible/editable-card-actions"
import { notifySuccess } from "@/components/crucible/notifications"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldError, FieldGroup } from "@/components/ui/field"
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import { crucibleKeys } from "@/data/crucible/query-keys"
import type { IdentityScope } from "@/data/crucible/query-keys"
import { projectQueryOptions } from "@/data/crucible/projects.queries"
import {
  resourceMetadataQueryOptions,
  resourceQueryOptions,
} from "@/data/crucible/resources.queries"
import { updateWorkspaceResourceMetadata } from "@/data/crucible/resources.functions"
import {
  HubApiClientError,
  hubErrorMessage,
  unwrapHubResult,
} from "@/data/crucible/result"
import type {
  WorkspaceMetadataValue,
  WorkspaceResourceDetail,
  WorkspaceScientificMetadata,
  WorkspaceScientificMetadataUpdate,
  WorkspaceScientificMetadataWrite,
} from "@/data/crucible/workspace-source"
import {
  DiscardChangesDialog,
  useDiscardProtection,
} from "@/components/forms/discard-changes"
import {
  fieldErrors,
  shouldShowFieldError,
} from "@/components/forms/field-state"
import { InlineError, SaveError } from "@/components/crucible/form-error"
import type { EditableResource } from "./scientific-metadata-editor"
import {
  MetadataInput,
  draftFromMetadata,
  metadataDraftResult,
  metadataDraftSchema,
} from "./metadata-input"
import { useAppForm } from "@/components/forms/app-form"

function metadataEqual(
  left: WorkspaceMetadataValue,
  right: WorkspaceMetadataValue
): boolean {
  if (left === right) return true
  if (typeof left !== "object" || left === null) return false
  if (typeof right !== "object" || right === null) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => metadataEqual(value, right[index]))
    )
  }
  const leftObject = left as Readonly<Record<string, WorkspaceMetadataValue>>
  const rightObject = right as Readonly<Record<string, WorkspaceMetadataValue>>
  const leftEntries = Object.entries(leftObject)
  const rightEntries = Object.entries(rightObject)
  return (
    leftEntries.length === rightEntries.length &&
    leftEntries.every(
      ([key, value]) =>
        Object.hasOwn(rightObject, key) &&
        metadataEqual(value, rightObject[key]!)
    )
  )
}

export function prettyScientificMetadata(
  metadata: WorkspaceScientificMetadata | null
): string {
  return JSON.stringify(metadata ?? {}, null, 2)
}

export function scientificMetadataWrite(
  stored: WorkspaceScientificMetadataUpdate,
  edited: WorkspaceScientificMetadata
): WorkspaceScientificMetadataWrite | null {
  if (metadataEqual(stored.scientific_metadata, edited)) return null
  return {
    etag: stored.etag ?? undefined,
    kind: "replace",
    metadata: edited,
  }
}

const scientificMetadataFormSchema = z.object({
  metadata: metadataDraftSchema,
})

export function mergeScientificMetadataUpdate(
  resource: WorkspaceResourceDetail | null | undefined,
  scientificMetadata: WorkspaceScientificMetadata | null
): WorkspaceResourceDetail | null | undefined {
  if (
    !resource ||
    (resource.kind !== "dataset" &&
      resource.kind !== "sample" &&
      resource.kind !== "instrument")
  ) {
    return resource
  }
  return { ...resource, scientific_metadata: scientificMetadata }
}

export function ScientificMetadataForm({
  fallback,
  ...props
}: {
  fallback: ReactNode
  mode: "api" | "fixture"
  onCancel: () => void
  onSaved: () => void
  resource: EditableResource
  scope: IdentityScope
}) {
  const stored = useQuery({
    ...resourceMetadataQueryOptions(props.scope, props.resource.unique_id),
    refetchOnMount: "always",
  })
  const unavailable = stored.isError
    ? "The scientific metadata could not be loaded for editing."
    : stored.data?.inexact && stored.isFetchedAfterMount
      ? "This metadata has whole numbers with too many digits to edit here without rounding them. Edit it with the Crucible Python client instead."
      : undefined
  if (unavailable) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Scientific metadata</CardTitle>
          <CardAction>
            <Button onClick={props.onCancel} variant="outline">
              Cancel
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <InlineError role="alert">{unavailable}</InlineError>
        </CardContent>
      </Card>
    )
  }
  if (!stored.data || !stored.isFetchedAfterMount) return fallback
  return <ScientificMetadataDraft {...props} stored={stored.data} />
}

function ScientificMetadataDraft({
  mode,
  onCancel,
  onSaved,
  resource,
  scope,
  stored: initial,
}: {
  mode: "api" | "fixture"
  onCancel: () => void
  onSaved: () => void
  resource: EditableResource
  scope: IdentityScope
  stored: WorkspaceScientificMetadataUpdate
}) {
  const queryClient = useQueryClient()
  const [stored, setStored] = useState(initial)
  const [saveError, setSaveError] = useState<string>()
  const mutation = useMutation({
    mutationFn: async (update: WorkspaceScientificMetadataWrite) =>
      unwrapHubResult(
        await updateWorkspaceResourceMetadata({
          data: {
            resourceKind: resource.kind,
            resourceMfid: resource.unique_id,
            scenario: fixtureScenarioFromScope(scope),
            update,
          },
        })
      ),
  })
  const form = useAppForm({
    defaultValues: {
      metadata: draftFromMetadata(stored.scientific_metadata),
    },
    validators: { onChange: scientificMetadataFormSchema },
    onSubmit: async ({ value }) => {
      setSaveError(undefined)
      const result = metadataDraftResult(value.metadata)
      if (!result.ok) return
      const update = scientificMetadataWrite(stored, result.metadata ?? {})
      if (!update) {
        form.reset()
        onSaved()
        return
      }
      await save(update)
    },
  })
  const isDirty = useStore(form.store, (state) => state.isDirty)
  const formIsSubmitting = useStore(form.store, (state) => state.isSubmitting)
  const isSubmitting = formIsSubmitting || mutation.isPending
  const discard = useDiscardProtection(isDirty, onCancel)
  const formId = `scientific-metadata-${resource.unique_id}`

  function showStoredMetadata(metadata: WorkspaceScientificMetadata) {
    if (resource.kind === "project") {
      queryClient.setQueryData(
        projectQueryOptions(scope, resource.unique_id).queryKey,
        (current) =>
          current ? { ...current, scientific_metadata: metadata } : current
      )
    } else {
      queryClient.setQueryData(
        resourceQueryOptions(scope, resource.unique_id).queryKey,
        (current) => mergeScientificMetadataUpdate(current, metadata)
      )
    }
  }

  async function reloadAfterConflict() {
    setSaveError(
      "The scientific metadata changed since you started editing, for example because ingestion added entries. Save again to replace it with your version, or cancel to see the current metadata."
    )
    try {
      const latest = await queryClient.fetchQuery({
        ...resourceMetadataQueryOptions(scope, resource.unique_id),
        staleTime: 0,
      })
      if (latest.inexact) {
        setSaveError(
          "The scientific metadata changed and now has whole numbers too long to edit here. Cancel to see it."
        )
        return
      }
      setStored(latest)
      showStoredMetadata(latest.scientific_metadata)
    } catch (error) {
      setSaveError(scientificMetadataSaveError(error))
    }
  }

  async function save(update: WorkspaceScientificMetadataWrite) {
    try {
      const confirmed = await mutation.mutateAsync(update)
      const detailKey =
        resource.kind === "project"
          ? projectQueryOptions(scope, resource.unique_id).queryKey
          : resourceQueryOptions(scope, resource.unique_id).queryKey
      showStoredMetadata(confirmed.scientific_metadata)
      if (mode === "api") {
        void queryClient.invalidateQueries({
          exact: true,
          queryKey: detailKey,
        })
        void queryClient.invalidateQueries({
          queryKey: {
            dataset: crucibleKeys.datasetLists,
            instrument: crucibleKeys.instrumentLists,
            project: crucibleKeys.projectLists,
            sample: crucibleKeys.sampleLists,
          }[resource.kind](scope),
        })
        void queryClient.invalidateQueries({
          queryKey: crucibleKeys.searches(scope),
        })
      }
      form.reset({
        metadata: draftFromMetadata(confirmed.scientific_metadata),
      })
      notifySuccess("Scientific metadata saved")
      onSaved()
    } catch (error) {
      if (
        error instanceof HubApiClientError &&
        error.details.conflictCode === "etag_mismatch"
      ) {
        await reloadAfterConflict()
        return
      }
      setSaveError(scientificMetadataSaveError(error))
    }
  }

  return (
    <>
      <Card aria-busy={isSubmitting}>
        <CardHeader>
          <CardTitle>Scientific metadata</CardTitle>
          <CardAction>
            <Badge variant="secondary">Editing</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              void form.handleSubmit()
            }}
          >
            <FieldGroup>
              <form.Field name="metadata">
                {(field) => {
                  const invalid = shouldShowFieldError(field)
                  return (
                    <Field onBlur={field.handleBlur}>
                      <MetadataInput
                        disabled={isSubmitting}
                        invalid={invalid}
                        onChange={field.handleChange}
                        value={field.state.value}
                      />
                      <FieldError errors={fieldErrors(field, { invalid })} />
                    </Field>
                  )
                }}
              </form.Field>
              <SaveError message={saveError} />
            </FieldGroup>
          </form>
        </CardContent>
        <form.Subscribe
          selector={(state) => [state.canSubmit, state.isDirty] as const}
        >
          {([canSubmit, dirty]) => (
            <EditableCardActions
              canSubmit={canSubmit}
              dirty={dirty}
              formId={formId}
              onCancel={discard.requestCancel}
              pending={isSubmitting}
            />
          )}
        </form.Subscribe>
      </Card>
      <DiscardChangesDialog {...discard.dialog} />
    </>
  )
}

function scientificMetadataSaveError(error: unknown) {
  return hubErrorMessage(
    error,
    "Scientific metadata could not be saved. Your changes are still here."
  )
}
