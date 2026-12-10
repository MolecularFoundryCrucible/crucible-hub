import { InlineError } from "./form-error"
import { useCallback, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"

import { ScanQrCodeIcon } from "@/components/crucible/icons"
import { IdentifierInput } from "@/components/crucible/identifier-input"
import { QrCodeScanner } from "@/components/crucible/qr-code-scanner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { extractMfidFromQrCode } from "@/lib/crucible-qr-code"
import { IconButton } from "@/components/ui/icon-button"

/** Scans an MFID from the camera; shown inside the search field. */
export function QrScannerAction() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<"scanner" | "manual">("scanner")
  const [manualValue, setManualValue] = useState("")
  const [manualError, setManualError] = useState<string>()
  const trigger = useRef<HTMLButtonElement>(null)

  const openResource = useCallback(
    (resourceMfid: string) => {
      setOpen(false)
      void navigate({
        params: { resourceMfid },
        search: {},
        state: { forceResourceApiResolution: true },
        to: "/resources/$resourceMfid",
      })
    },
    [navigate]
  )

  function resetAfterClose(isOpen: boolean) {
    if (isOpen) return
    setMode("scanner")
    setManualValue("")
    setManualError(undefined)
  }

  function submitManualValue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const mfid = extractMfidFromQrCode(manualValue, window.location.hostname)
    if (!mfid) {
      setManualError("Enter a complete MFID or a recognized Crucible link.")
      return
    }
    openResource(mfid)
  }

  return (
    <Dialog
      onOpenChange={setOpen}
      onOpenChangeComplete={resetAfterClose}
      open={open}
    >
      <DialogTrigger
        render={
          <IconButton
            inputGroup
            label="Scan QR code"
            ref={trigger}
            size="icon-sm"
            tooltipProps={{ side: "bottom" }}
          />
        }
      >
        <ScanQrCodeIcon aria-hidden="true" className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl" finalFocus={trigger}>
        <DialogHeader>
          <DialogTitle>
            {mode === "scanner" ? "Scan an MFID" : "Open by MFID"}
          </DialogTitle>
          {mode === "manual" ? (
            <DialogDescription>
              Enter a complete MFID or paste a recognized Crucible resource
              link.
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {mode === "scanner" ? (
          <QrCodeScanner
            onBack={() => setMode("manual")}
            onMfid={openResource}
          />
        ) : (
          <form className="grid gap-3" onSubmit={submitManualValue}>
            <label className="sr-only" htmlFor="scanner-manual-mfid">
              MFID or Crucible link
            </label>
            <IdentifierInput
              autoFocus
              id="scanner-manual-mfid"
              maxLength={500}
              onChange={(event) => {
                setManualValue(event.target.value)
                setManualError(undefined)
              }}
              placeholder="MFID or Crucible link"
              required
              value={manualValue}
            />
            {manualError ? <InlineError>{manualError}</InlineError> : null}
            <div className="flex flex-col gap-2 @fields:flex-row">
              <Button type="submit">Open resource</Button>
              <Button
                onClick={() => setMode("scanner")}
                type="button"
                variant="outline"
              >
                <ScanQrCodeIcon aria-hidden="true" data-icon="inline-start" />
                Use camera
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
