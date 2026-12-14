import { useEffect, useRef, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { AuthPage } from "@/components/crucible/auth-page"
import { reauthenticationHref } from "@/components/crucible/reauthentication"
import { Button } from "@/components/ui/button"
import { startWorkspaceAccountLinkFn } from "@/data/crucible/account-identities.functions"
import {
  accountLinkAttempt,
  accountLinkOutcomes,
  finishAccountLinkInPopup,
  markAccountLinkPopup,
  postAccountLinkOutcome,
} from "@/features/account-profile/account-link-popup"
import type { AccountLinkOutcome } from "@/features/account-profile/account-link-popup"
import { hubPageTitle } from "@/lib/page-title"

export const Route = createFileRoute("/account-link")({
  head: () => ({ meta: [{ title: hubPageTitle("Add sign-in method") }] }),
  validateSearch: z.object({
    link: z.enum(accountLinkOutcomes).optional().catch(undefined),
    provider: z
      .string()
      .regex(/^[A-Za-z0-9_.-]{1,64}$/)
      .optional()
      .catch(undefined),
    reauthenticated: z.boolean().optional().catch(undefined),
  }),
  component: AccountLink,
})

function AccountLink() {
  const { link, provider, reauthenticated } = Route.useSearch()
  const [outcome, setOutcome] = useState<AccountLinkOutcome | "unrecognized">()
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const finish = (next: AccountLinkOutcome) => {
      setOutcome(next)
      if (postAccountLinkOutcome(next)) window.close()
    }
    if (link) {
      if (finishAccountLinkInPopup(link)) {
        setOutcome(link)
        window.close()
      } else {
        window.location.replace(`/hub/account/sign-in?link=${link}`)
      }
      return
    }
    if (!provider || accountLinkAttempt()?.providerKey !== provider) {
      setOutcome("unrecognized")
      return
    }
    markAccountLinkPopup()
    startWorkspaceAccountLinkFn({ data: { providerKey: provider } })
      .then((result) => {
        if (result.status === "ok") {
          window.location.replace(result.data.authorizationUrl)
        } else if (
          result.error.kind === "reauthentication-required" &&
          !reauthenticated
        ) {
          window.location.replace(
            reauthenticationHref(
              `/hub/account-link?${new URLSearchParams({ provider, reauthenticated: "true" })}`
            )
          )
        } else {
          finish(
            result.error.conflictCode === "too_many_links"
              ? "limited"
              : "failed"
          )
        }
      })
      .catch(() => finish("failed"))
  }, [link, provider, reauthenticated])

  if (!outcome) {
    return (
      <AuthPage
        description={
          link ? undefined : "Taking you to the provider to sign in."
        }
        title="Add sign-in method"
      >
        {null}
      </AuthPage>
    )
  }

  return (
    <AuthPage
      description={
        outcome === "unrecognized"
          ? "Add sign-in methods from your account's Sign-in page."
          : "Continue on your account's Sign-in page."
      }
      title={
        outcome === "linked"
          ? "Sign-in method added"
          : outcome === "verified"
            ? "Sign-in method verified"
            : "Sign-in method not added"
      }
    >
      <Button
        className="w-full"
        nativeButton={false}
        render={
          <a
            href={
              outcome === "unrecognized"
                ? "/hub/account/sign-in"
                : `/hub/account/sign-in?link=${outcome}`
            }
          />
        }
        size="lg"
        variant="outline"
      >
        Go to sign-in methods
      </Button>
    </AuthPage>
  )
}
