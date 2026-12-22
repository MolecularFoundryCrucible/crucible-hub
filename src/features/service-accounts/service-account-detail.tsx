import { InlineError } from "@/components/crucible/form-error"
import { useState } from "react"
import { useStore } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"

import { ConfirmationDialog } from "@/components/crucible/confirmation-dialog"
import { RotateCredentialAction } from "@/components/crucible/api-credential-card"
import {
  EditableCardActions,
  EditableCardTrigger,
} from "@/components/crucible/editable-card-actions"
import { PersonProfileFields } from "@/components/crucible/person-profile-fields"
import { PlatformRoleDialog } from "@/components/crucible/platform-role-dialog"
import type { PlatformRole } from "@/components/crucible/platform-role-dialog"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { applyPersonProfileUpdate } from "@/data/crucible/cache-effects"
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import type { IdentityScope } from "@/data/crucible/query-keys"
import { crucibleKeys } from "@/data/crucible/query-keys"
import { hubErrorMessage, unwrapHubResult } from "@/data/crucible/result"
import {
  rotateWorkspaceServiceAccountKey,
  updateWorkspaceServiceAccount,
  updateWorkspaceServiceAccountPlatformRole,
} from "@/data/crucible/service-accounts.functions"
import type {
  WorkspaceMode,
  WorkspaceServiceAccountCredential,
  WorkspaceServiceAccountDetail,
  WorkspaceServiceAccountPlatformRole,
  WorkspaceServiceAccountProfileUpdate,
} from "@/data/crucible/workspace-source"
import {
  DiscardChangesDialog,
  useDiscardProtection,
} from "@/components/forms/discard-changes"
import { USERNAME_MAX_LENGTH, usernameSchema } from "@/data/crucible/slugs"
import { OneTimeCredentialDialog } from "./one-time-credential-dialog"
import {
  hubActionError,
  withReauthentication,
} from "@/components/crucible/reauthentication"
import { useEditBaseline } from "@/components/forms/use-edit-baseline"
import { useAppForm } from "@/components/forms/app-form"

const serviceAccountProfileSchema = z.object({
  first_name: z.string().trim().max(255),
  last_name: z.string().trim().max(255),
  username: usernameSchema,
})

type ProfileValues = z.infer<typeof serviceAccountProfileSchema>

function serviceAccountProfileFormSchema(
  account: WorkspaceServiceAccountDetail
) {
  return serviceAccountProfileSchema.superRefine((values, context) => {
    for (const field of ["first_name", "last_name"] as const) {
      if (!values[field] && account[field].trim()) {
        context.addIssue({
          code: "custom",
          message:
            field === "first_name"
              ? "Enter a first name."
              : "Enter a last name.",
          path: [field],
        })
      }
    }
  })
}

const platformRoleDescriptions = {
  admin: "Full platform administration.",
  contributor: "Platform-wide read and create access.",
  none: "No platform-wide role. Resource-specific access and the API key remain unchanged.",
} satisfies Record<WorkspaceServiceAccountPlatformRole, string>

function mergeServiceAccountDetail(
  updated: WorkspaceServiceAccountDetail,
  current: WorkspaceServiceAccountDetail | undefined
): WorkspaceServiceAccountDetail {
  return {
    ...updated,
    api_key_status: updated.api_key_status
      ? {
          ...updated.api_key_status,
          last_used_at:
            updated.api_key_status.last_used_at ??
            current?.api_key_status?.last_used_at ??
            null,
        }
      : (current?.api_key_status ?? null),
    last_active_at: updated.last_active_at ?? current?.last_active_at ?? null,
  }
}

function profileValues(account: WorkspaceServiceAccountDetail): ProfileValues {
  return {
    first_name: account.first_name,
    last_name: account.last_name,
    username: account.username,
  }
}

function profileChanges(
  account: WorkspaceServiceAccountDetail,
  values: ProfileValues
): WorkspaceServiceAccountProfileUpdate {
  const normalized = serviceAccountProfileSchema.parse(values)
  const initial = profileValues(account)
  const changes: WorkspaceServiceAccountProfileUpdate = {}
  for (const field of ["first_name", "last_name"] as const) {
    if (normalized[field] && normalized[field] !== initial[field]) {
      changes[field] = normalized[field]
    }
  }
  if (normalized.username !== initial.username) {
    changes.username = normalized.username
  }
  return changes
}

export function ServiceAccountProfileCard({
  account,
  canChangePlatformRole,
  mode,
  scope,
}: {
  account: WorkspaceServiceAccountDetail
  canChangePlatformRole: boolean
  mode: WorkspaceMode
  scope: IdentityScope
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const baseline = useEditBaseline(account, editing)
  const [error, setError] = useState<string>()
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [roleUpdated, setRoleUpdated] = useState(false)
  const mutation = useMutation({
    mutationFn: async (changes: WorkspaceServiceAccountProfileUpdate) =>
      unwrapHubResult(
        await updateWorkspaceServiceAccount({
          data: {
            changes,
            scenario: fixtureScenarioFromScope(scope),
            serviceAccountMfid: account.unique_id,
          },
        })
      ),
  })
  const form = useAppForm({
    defaultValues: profileValues(baseline),
    validators: { onChange: serviceAccountProfileFormSchema(baseline) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const changes = profileChanges(baseline, value)
      if (Object.keys(changes).length === 0) return
      try {
        const updated = await mutation.mutateAsync(changes)
        queryClient.setQueryData(
          crucibleKeys.serviceAccountAdmin(scope, account.unique_id),
          (current: WorkspaceServiceAccountDetail | undefined) =>
            mergeServiceAccountDetail(updated, current)
        )
        void Promise.all([
          applyPersonProfileUpdate(queryClient, scope, updated),
          queryClient.invalidateQueries({
            queryKey: crucibleKeys.serviceAccountLists(scope),
            refetchType: mode === "api" ? "active" : "none",
          }),
        ])
        form.reset({
          first_name: updated.first_name,
          last_name: updated.last_name,
          username: updated.username,
        })
        setEditing(false)
      } catch (cause) {
        setError(
          hubErrorMessage(
            cause,
            "The service-account profile could not be saved."
          )
        )
      }
    },
  })
  const roleMutation = useMutation({
    mutationFn: async (platformRole: WorkspaceServiceAccountPlatformRole) =>
      unwrapHubResult(
        await updateWorkspaceServiceAccountPlatformRole({
          data: {
            platformRole,
            scenario: fixtureScenarioFromScope(scope),
            serviceAccountMfid: account.unique_id,
          },
        })
      ),
  })
  const dirty = useStore(form.store, (state) => state.isDirty)
  const submitting = useStore(form.store, (state) => state.isSubmitting)
  const discard = useDiscardProtection(dirty, () => {
    form.reset()
    setError(undefined)
    setEditing(false)
  })
  const formId = `service-account-profile-${account.unique_id}`

  function openRoleDialog() {
    setRoleUpdated(false)
    setRoleDialogOpen(true)
  }

  async function changePlatformRole(role: PlatformRole) {
    const updated = await roleMutation.mutateAsync(role)
    queryClient.setQueryData(
      crucibleKeys.serviceAccountAdmin(scope, account.unique_id),
      (current: WorkspaceServiceAccountDetail | undefined) =>
        mergeServiceAccountDetail(updated, current)
    )
    void queryClient.invalidateQueries({
      queryKey: crucibleKeys.serviceAccountLists(scope),
      refetchType: mode === "api" ? "active" : "none",
    })
  }

  if (!editing) {
    return (
      <>
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardAction>
              <div className="flex flex-wrap justify-end gap-2">
                {canChangePlatformRole ? (
                  <Button onClick={openRoleDialog} size="sm" variant="outline">
                    Change role
                  </Button>
                ) : null}
                <EditableCardTrigger
                  label="Edit profile"
                  onClick={() => setEditing(true)}
                />
              </div>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {roleUpdated ? (
              <p aria-live="polite" className="text-body text-success">
                Platform role updated. Access changes may take about a minute to
                propagate.
              </p>
            ) : null}
            <PersonProfileFields
              lastActiveAt={account.last_active_at ?? null}
              person={account}
              platformRole={account.platform_role}
            />
          </CardContent>
        </Card>
        <PlatformRoleDialog
          currentRole={account.platform_role}
          id="service-account-platform-role"
          onChanged={() => setRoleUpdated(true)}
          onChange={changePlatformRole}
          onOpenChange={setRoleDialogOpen}
          open={roleDialogOpen}
          roleDescriptions={platformRoleDescriptions}
        />
      </>
    )
  }

  return (
    <>
      <Card aria-busy={submitting}>
        <CardHeader>
          <CardTitle>Edit profile</CardTitle>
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
            <fieldset disabled={submitting}>
              <FieldGroup>
                <div className="grid grid-cols-2 gap-4">
                  {(["first_name", "last_name"] as const).map((name) => (
                    <form.AppField key={name} name={name}>
                      {(field) => (
                        <field.TextField
                          label={profileFieldLabel(name)}
                          maxLength={255}
                        />
                      )}
                    </form.AppField>
                  ))}
                </div>
                <form.AppField name="username">
                  {(field) => (
                    <field.TextField
                      label={profileFieldLabel("username")}
                      maxLength={USERNAME_MAX_LENGTH}
                      required
                    />
                  )}
                </form.AppField>
              </FieldGroup>
            </fieldset>
            {error ? <InlineError className="mt-4">{error}</InlineError> : null}
          </form>
        </CardContent>
        <form.Subscribe
          selector={(state) =>
            [state.canSubmit, state.isDirty, state.isSubmitting] as const
          }
        >
          {([canSubmit, isDirty, isSubmitting]) => (
            <EditableCardActions
              canSubmit={canSubmit}
              dirty={isDirty}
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

export function RotateServiceAccountKeyAction({
  account,
  scope,
}: {
  account: WorkspaceServiceAccountDetail
  scope: IdentityScope
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [credential, setCredential] =
    useState<WorkspaceServiceAccountCredential>()
  const [error, setError] = useState<React.ReactNode>()
  const mutation = useMutation({
    mutationFn: () =>
      withReauthentication(async () =>
        unwrapHubResult(
          await rotateWorkspaceServiceAccountKey({
            data: {
              scenario: fixtureScenarioFromScope(scope),
              serviceAccountMfid: account.unique_id,
            },
          })
        )
      ),
  })

  async function rotateKey() {
    setError(undefined)
    try {
      const nextCredential = await mutation.mutateAsync()
      setConfirming(false)
      setCredential(nextCredential)
      void Promise.all(
        [
          crucibleKeys.serviceAccountAdmin(scope, account.unique_id),
          crucibleKeys.userApiKeyQueries(scope, account.unique_id),
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
      )
    } catch (cause) {
      setError(
        hubActionError(
          cause,
          "The API key could not be rotated.",
          undefined,
          () => void rotateKey()
        )
      )
    }
  }

  return (
    <>
      <RotateCredentialAction
        label="Rotate key"
        onClick={() => setConfirming(true)}
      />
      <ConfirmationDialog
        kind="alert"
        confirmLabel="Rotate key"
        description="The current key will stop working immediately. Existing integrations must be updated with the replacement key. To switch without downtime, create a new key instead, deploy it, then revoke the old one."
        error={error}
        onConfirm={() => void rotateKey()}
        onOpenChange={setConfirming}
        open={confirming}
        pending={mutation.isPending}
        pendingLabel="Rotating key"
        title="Rotate API key?"
        variant="destructive"
      />
      <OneTimeCredentialDialog
        credential={credential}
        onClose={() => setCredential(undefined)}
        title="API key rotated"
      />
    </>
  )
}

function profileFieldLabel(field: keyof ProfileValues) {
  if (field === "first_name") return "First name"
  if (field === "last_name") return "Last name"
  return "Username"
}
