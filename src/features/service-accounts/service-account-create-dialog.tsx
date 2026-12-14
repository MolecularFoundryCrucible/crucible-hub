import { InlineError } from "@/components/crucible/form-error"
import { useState } from "react"
import { useStore } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { z } from "zod"

import { IdentifierInput } from "@/components/crucible/identifier-input"
import { PendingIcon } from "@/components/crucible/pending-icon"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { UsernameField } from "@/components/forms/identifier-fields"
import { useSlugConflict } from "@/components/forms/slug-availability"
import {
  fieldErrors,
  shouldShowFieldError,
  fieldControlId,
} from "@/components/forms/field-state"
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import type { IdentityScope } from "@/data/crucible/query-keys"
import { createWorkspaceServiceAccount } from "@/data/crucible/service-accounts.functions"
import { usernameSchema } from "@/data/crucible/slugs"
import { hubConflictFields, unwrapHubResult } from "@/data/crucible/result"
import type { WorkspaceServiceAccountCredential } from "@/data/crucible/workspace-source"
import {
  hubActionError,
  signInAgainAction,
  withReauthentication,
} from "@/components/crucible/reauthentication"
import { useAppForm } from "@/components/forms/app-form"

const createServiceAccountSchema = z.object({
  unique_id: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value),
      "Enter a 26-character MFID or leave this field empty."
    ),
  username: usernameSchema,
})

export function ServiceAccountCreateDialog({
  onCreated,
  onOpenChange,
  open,
  scope,
}: {
  onCreated: (credential: WorkspaceServiceAccountCredential) => void
  onOpenChange: (open: boolean) => void
  open: boolean
  scope: IdentityScope
}) {
  const [error, setError] = useState<React.ReactNode>()
  const usernameConflict = useSlugConflict()
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof createServiceAccountSchema>) =>
      withReauthentication(async () =>
        unwrapHubResult(
          await createWorkspaceServiceAccount({
            data: {
              scenario: fixtureScenarioFromScope(scope),
              unique_id: values.unique_id || undefined,
              username: values.username,
            },
          })
        )
      ),
  })
  const form = useAppForm({
    defaultValues: { unique_id: "", username: "" },
    validators: {
      onChange: createServiceAccountSchema,
      onSubmit: createServiceAccountSchema,
    },
    onSubmit: async ({ value }) => {
      setError(undefined)
      try {
        const credential = await mutation.mutateAsync(value)
        onOpenChange(false)
        onCreated(credential)
      } catch (cause) {
        if (hubConflictFields(cause, ["username"]).includes("username")) {
          usernameConflict.reject(value.username)
        }
        setError(
          hubActionError(
            cause,
            "The service account could not be created.",
            undefined,
            () => void form.handleSubmit()
          )
        )
      }
    },
  })
  const pending = useStore(form.store, (state) => state.isSubmitting)
  const signInAgain = signInAgainAction(error)

  function setOpen(nextOpen: boolean) {
    if (!nextOpen && pending) return
    onOpenChange(nextOpen)
  }

  function resetAfterClose(isOpen: boolean) {
    if (isOpen) return
    form.reset()
    setError(undefined)
    usernameConflict.reset()
  }

  return (
    <Dialog
      onOpenChange={setOpen}
      onOpenChangeComplete={resetAfterClose}
      open={open}
    >
      <DialogContent showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Create service account</DialogTitle>
        </DialogHeader>
        <form
          id="service-account-create"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <fieldset disabled={pending}>
            <FieldGroup>
              <form.Field name="username">
                {(field) => (
                  <UsernameField
                    {...usernameConflict.fieldProps}
                    autoComplete="off"
                    autoFocus
                    field={field}
                    placeholder="e.g. beamline-7-uploader"
                    required
                    scenario={fixtureScenarioFromScope(scope)}
                  />
                )}
              </form.Field>
              <form.Field name="unique_id">
                {(field) => {
                  const invalid = shouldShowFieldError(field)
                  return (
                    <Field data-invalid={invalid}>
                      <FieldLabel htmlFor={fieldControlId(field)} optional>
                        MFID
                      </FieldLabel>
                      <IdentifierInput
                        aria-invalid={invalid || undefined}
                        id={fieldControlId(field)}
                        maxLength={26}
                        onBlur={field.handleBlur}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                        value={field.state.value}
                      />
                      <FieldError errors={fieldErrors(field)} />
                    </Field>
                  )
                }}
              </form.Field>
            </FieldGroup>
          </fieldset>
          {error ? (
            <InlineError className="mt-4">
              {signInAgain?.notice ?? error}
            </InlineError>
          ) : null}
        </form>
        <form.Subscribe
          selector={(state) => usernameConflict.isTaken(state.values.username)}
        >
          {(usernameTaken) => (
            <DialogFooter>
              <Button
                pending={pending}
                onClick={() => setOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              {signInAgain ? (
                <Button onClick={signInAgain.onClick} type="button">
                  {signInAgain.label}
                </Button>
              ) : (
                <Button
                  disabled={usernameTaken}
                  pending={pending}
                  form="service-account-create"
                  type="submit"
                >
                  {pending ? (
                    <>
                      <PendingIcon data-icon="inline-start" />
                      Creating
                    </>
                  ) : (
                    "Create"
                  )}
                </Button>
              )}
            </DialogFooter>
          )}
        </form.Subscribe>
      </DialogContent>
    </Dialog>
  )
}
