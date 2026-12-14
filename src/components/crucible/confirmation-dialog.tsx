import { useId } from "react"

import { InlineError } from "./form-error"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DelayedPendingIcon } from "@/components/crucible/pending-icon"
import { signInAgainAction } from "@/components/crucible/reauthentication"

type ConfirmationProps = {
  cancelLabel?: string
  children?: React.ReactNode
  confirmDisabled?: boolean
  confirmLabel: string
  description: React.ReactNode
  error?: React.ReactNode
  kind?: "dialog" | "alert"
  onCancelPending?: () => void
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  open: boolean
  pendingCancelDisabled?: boolean
  pendingCancelLabel?: string
  secondaryAction?: { label: string; onClick: () => void }
  title: React.ReactNode
  variant?: "default" | "destructive"
} & (
  | { pending?: undefined; pendingLabel?: undefined }
  | { pending: boolean; pendingLabel: string }
)

export function ConfirmationDialog({
  cancelLabel = "Cancel",
  children,
  confirmDisabled = false,
  confirmLabel,
  description,
  error,
  kind = "dialog",
  onCancelPending,
  onConfirm,
  onOpenChange,
  onOpenChangeComplete,
  open,
  pending = false,
  pendingCancelDisabled = false,
  pendingCancelLabel = "Stop",
  pendingLabel,
  secondaryAction,
  title,
  variant = "default",
}: ConfirmationProps) {
  const confirmLabelId = useId()
  const signInAgain = signInAgainAction(error)
  const shownError = signInAgain ? signInAgain.notice : error
  const confirm = signInAgain ? signInAgain.onClick : onConfirm
  const activeConfirmLabel = pending
    ? (pendingLabel ?? confirmLabel)
    : (signInAgain?.label ?? confirmLabel)
  const confirmVariant =
    variant === "destructive" ? "destructive-solid" : variant
  const secondary = secondaryAction ? (
    <Button
      pending={pending}
      onClick={secondaryAction.onClick}
      type="button"
      variant="outline"
    >
      {secondaryAction.label}
    </Button>
  ) : null
  const activeCancelLabel =
    pending && onCancelPending ? pendingCancelLabel : cancelLabel
  const cancelDisabled = pending && (!onCancelPending || pendingCancelDisabled)
  if (kind === "alert") {
    return (
      <AlertDialog
        onOpenChange={(nextOpen) => {
          if (!pending) onOpenChange(nextOpen)
        }}
        onOpenChangeComplete={onOpenChangeComplete}
        open={open}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          <ConfirmationError>{shownError}</ConfirmationError>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={cancelDisabled}
              onClick={(event) => {
                if (!pending || !onCancelPending) return
                event.preventDefault()
                onCancelPending()
              }}
            >
              {activeCancelLabel}
            </AlertDialogCancel>
            {secondary}
            <AlertDialogAction
              aria-labelledby={confirmLabelId}
              disabled={confirmDisabled && !signInAgain}
              pending={pending}
              onClick={(event) => {
                event.preventDefault()
                confirm()
              }}
              variant={confirmVariant}
            >
              <DelayedPendingIcon
                data-icon="inline-start"
                pending={Boolean(pending)}
              />
              <span id={confirmLabelId}>{activeConfirmLabel}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  }
  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        if (!pending) onOpenChange(nextOpen)
      }}
      onOpenChangeComplete={onOpenChangeComplete}
      open={open}
    >
      <DialogContent showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <ConfirmationError>{shownError}</ConfirmationError>
        <DialogFooter>
          <Button
            disabled={cancelDisabled}
            onClick={() => {
              if (pending) onCancelPending?.()
              else onOpenChange(false)
            }}
            type="button"
            variant="outline"
          >
            {activeCancelLabel}
          </Button>
          {secondary}
          <Button
            aria-labelledby={confirmLabelId}
            disabled={confirmDisabled && !signInAgain}
            pending={pending}
            onClick={confirm}
            type="button"
            variant={confirmVariant}
          >
            <DelayedPendingIcon
              data-icon="inline-start"
              pending={Boolean(pending)}
            />
            <span id={confirmLabelId}>{activeConfirmLabel}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmationError({ children }: { children?: React.ReactNode }) {
  if (!children) return null
  return <InlineError render={<div />}>{children}</InlineError>
}
