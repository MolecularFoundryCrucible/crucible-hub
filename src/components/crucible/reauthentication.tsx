import { isValidElement, useEffect, useRef, useState } from "react"
import type { MouseEvent, ReactNode } from "react"

import { ReauthenticationIcon } from "@/components/crucible/icons"
import { notifySuccess } from "@/components/crucible/notifications"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { HubApiClientError, hubErrorMessage } from "@/data/crucible/result"
import {
  reauthenticationClosedGraceMs,
  reauthenticationPollMs,
} from "@/lib/timing"

const REAUTHENTICATED_HASH = "#reauthenticated"
export const REAUTHENTICATION_CHANNEL = "crucible-hub-reauthentication"

function reauthenticationRequired(error: unknown) {
  return (
    error instanceof HubApiClientError &&
    error.details.kind === "reauthentication-required"
  )
}

export function reauthenticationHref(returnTo: string) {
  return `/hub/auth/login?${new URLSearchParams({ max_age: "0", returnTo })}`
}

function redirectReturnTo() {
  return typeof window === "undefined"
    ? "/hub/"
    : `${window.location.pathname}${window.location.search}${REAUTHENTICATED_HASH}`
}

function openReauthenticationPopup() {
  return window.open(
    reauthenticationHref("/hub/reauthenticated"),
    "crucible-hub-reauthentication",
    "popup,width=520,height=720"
  )
}

function confirmInPopup(): Promise<boolean> {
  const popup = openReauthenticationPopup()
  if (!popup) return Promise.resolve(false)
  return reauthenticationFinished(popup)
}

function reauthenticationFinished(popup: Window): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new BroadcastChannel(REAUTHENTICATION_CHANNEL)
    let closedAt: number | null = null
    const finish = (confirmed: boolean) => {
      window.clearInterval(watch)
      channel.close()
      resolve(confirmed)
    }
    channel.onmessage = () => finish(true)
    const watch = window.setInterval(() => {
      if (!popup.closed) return
      closedAt ??= Date.now()
      if (Date.now() - closedAt >= reauthenticationClosedGraceMs) finish(false)
    }, reauthenticationPollMs)
  })
}

export async function withReauthentication<T>(
  attempt: () => Promise<T>
): Promise<T> {
  try {
    return await attempt()
  } catch (error) {
    if (!reauthenticationRequired(error) || !(await confirmInPopup())) {
      throw error
    }
    return attempt()
  }
}

type ReauthenticationPromptProps = {
  action?: boolean
  reason: string
  retry?: () => void
}

function ReauthenticationPrompt({
  action = true,
  reason,
  retry,
}: ReauthenticationPromptProps) {
  const [confirmed, setConfirmed] = useState(false)
  const opened = useRef(false)

  useEffect(() => {
    const channel = new BroadcastChannel(REAUTHENTICATION_CHANNEL)
    channel.onmessage = () => {
      if (!opened.current) return
      opened.current = false
      if (retry) {
        retry()
        return
      }
      setConfirmed(true)
      notifySuccess("Signed in again", "You can retry the action now.")
    }
    return () => channel.close()
  }, [retry])

  function openPopup(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!openReauthenticationPopup()) return
    opened.current = true
    event.preventDefault()
  }

  if (confirmed) {
    return (
      <span className="text-foreground" role="status">
        Signed in again. Try the action again.
      </span>
    )
  }

  return (
    <Alert role={undefined}>
      <ReauthenticationIcon aria-hidden="true" />
      <AlertDescription>
        <span>{reason}</span>
        {action ? (
          <Button
            nativeButton={false}
            render={
              <a
                href={reauthenticationHref(redirectReturnTo())}
                onClick={openPopup}
              />
            }
            size="sm"
            variant="outline"
          >
            Sign in again
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}

/**
 * When an error asks for a recent sign-in, the dialog's main button becomes
 * Sign in again and the notice keeps only the reason.
 */
export function signInAgainAction(error: ReactNode) {
  if (!isValidElement<ReauthenticationPromptProps>(error)) return null
  if (error.type !== ReauthenticationPrompt) return null
  const { reason, retry } = error.props
  return {
    label: "Sign in again",
    notice: <ReauthenticationPrompt action={false} reason={reason} />,
    onClick: () => {
      const popup = openReauthenticationPopup()
      if (!popup) {
        window.location.assign(reauthenticationHref(redirectReturnTo()))
        return
      }
      void reauthenticationFinished(popup).then((confirmed) => {
        if (!confirmed) return
        if (retry) retry()
        else notifySuccess("Signed in again", "You can retry the action now.")
      })
    },
  }
}

export function hubActionError(
  error: unknown,
  fallback: string,
  reason = "Issuing credentials needs a recent sign-in.",
  retry?: () => void
): React.ReactNode {
  if (!reauthenticationRequired(error)) return hubErrorMessage(error, fallback)
  return <ReauthenticationPrompt reason={reason} retry={retry} />
}

export function useReauthenticationNotice() {
  useEffect(() => {
    if (window.location.hash !== REAUTHENTICATED_HASH) return
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`
    )
    notifySuccess("Signed in again", "You can retry the action now.")
  }, [])
}
