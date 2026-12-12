import { createFileRoute } from "@tanstack/react-router"
import { useEffect } from "react"
import { z } from "zod"

import { AuthPage } from "@/components/crucible/auth-page"
import {
  SignOutSuccessIcon,
  SignOutWarningIcon,
} from "@/components/crucible/icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { hubLoginHref } from "@/data/crucible/hub-login-link"
import {
  getHubSessionSnapshot,
  getHubSignInOptions,
} from "@/data/crucible/session.functions"
import { announceHubSignOut } from "@/data/crucible/session-tabs"

export const Route = createFileRoute("/auth/sign-in")({
  validateSearch: z.object({
    incomplete: z.boolean().optional().catch(undefined),
    returnTo: z.string().max(1024).optional().catch(undefined),
    signedOut: z
      .enum(["complete", "revocation-unconfirmed"])
      .optional()
      .catch(undefined),
  }),
  loader: () => getHubSignInOptions(),
  component: SignInPage,
})

function SignInPage() {
  const { incomplete, returnTo, signedOut } = Route.useSearch()
  const { methods, origin } = Route.useLoaderData()
  useEffect(() => {
    if (!signedOut) return
    void getHubSessionSnapshot()
      .then((snapshot) => {
        if (!snapshot) announceHubSignOut()
      })
      .catch(() => undefined)
  }, [signedOut])

  const offersOrcid = methods?.some((method) => method.is_orcid) ?? false

  return (
    <AuthPage
      title="Sign in to Crucible"
      footer={
        signedOut && offersOrcid ? (
          <>
            <span>Your ORCID session may still be active.</span>
            <Button
              nativeButton={false}
              render={
                <a
                  href="https://orcid.org"
                  referrerPolicy="no-referrer"
                  rel="noopener noreferrer"
                />
              }
              size="sm"
              variant="ghost"
            >
              Open ORCID
            </Button>
          </>
        ) : null
      }
    >
      <div className="flex flex-col gap-auth-brand-gap">
        {signedOut === "complete" ? (
          <Badge
            className="max-w-full whitespace-normal"
            role="status"
            variant="success"
          >
            <SignOutSuccessIcon aria-hidden="true" />
            You've signed out.
          </Badge>
        ) : signedOut === "revocation-unconfirmed" ? (
          <Badge
            className="max-w-full whitespace-normal"
            role="status"
            variant="warning"
          >
            <SignOutWarningIcon aria-hidden="true" />
            Signed out here. API revocation could not be confirmed.
          </Badge>
        ) : incomplete ? (
          <Badge
            className="max-w-full whitespace-normal"
            role="status"
            variant="secondary"
          >
            You weren't signed in.
          </Badge>
        ) : null}
        <Button
          nativeButton={false}
          render={<a href={hubLoginHref(origin, returnTo)} />}
          size="lg"
          variant="outline"
        >
          Sign in
        </Button>
      </div>
    </AuthPage>
  )
}
