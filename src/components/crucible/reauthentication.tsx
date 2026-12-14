import { useEffect, useRef, useState } from "react"
import type { MouseEvent } from "react"

import { ReauthenticationIcon } from "@/components/crucible/icons"
import { notifySuccess } from "@/components/crucible/notifications"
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

function ReauthenticationPrompt({
  reason,
  retry,
}: {
  reason: string
  retry?: () => void
}) {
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
        Signed in again. Try the action again; what you entered is unchanged.
      </span>
    )
  }

  return (
    <span className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-foreground">
      <ReauthenticationIcon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
      <span className="flex min-w-0 flex-col items-start gap-2">
        <span>{reason} What you entered stays here.</span>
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
      </span>
    </span>
  )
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
