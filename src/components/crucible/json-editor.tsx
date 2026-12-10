import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"
import type { createJsonEditor } from "./json-editor-view"

type JsonEditorHandle = ReturnType<typeof createJsonEditor>

export function JsonEditor({
  ariaLabel,
  className,
  disabled = false,
  invalid,
  onChange,
  validate,
  value,
}: {
  ariaLabel: string
  className?: string
  disabled?: boolean
  invalid?: boolean
  onChange: (value: string) => void
  validate?: (value: string) => string | null
  value: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const editor = useRef<JsonEditorHandle>(null)
  const initial = useRef({ disabled, invalid, onChange, validate, value })
  initial.current = { disabled, invalid, onChange, validate, value }

  useEffect(() => {
    let cancelled = false
    void import("./json-editor-view").then(({ createJsonEditor }) => {
      if (cancelled || !container.current) return
      const current = initial.current
      editor.current = createJsonEditor(container.current, {
        ariaLabel,
        disabled: current.disabled,
        doc: current.value,
        invalid: current.invalid,
        onChange: current.onChange,
        validate: current.validate,
      })
    })
    return () => {
      cancelled = true
      editor.current?.destroy()
      editor.current = null
    }
  }, [ariaLabel])

  useEffect(() => {
    editor.current?.setDoc(value)
  }, [value])

  useEffect(() => {
    editor.current?.setDisabled(disabled)
  }, [disabled])

  useEffect(() => {
    editor.current?.setInvalid(invalid)
  }, [invalid])

  useEffect(() => {
    editor.current?.setOnChange(onChange)
  }, [onChange])

  return (
    <div
      className={cn(
        "h-metadata-editor-height resize-y overflow-hidden rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-invalid:border-destructive",
        disabled && "opacity-50",
        className
      )}
      data-invalid={invalid || undefined}
      data-slot="json-editor"
      ref={container}
    />
  )
}
