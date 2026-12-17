import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formatSizeInput } from "@/lib/format"

export type SizeRangeValue = { max?: string; min?: string }

/** A chip label for size bounds in bytes, such as "Size: at least 20 MB". */
export function sizeRangeLabel(
  label: string,
  bounds: { sizeMax?: number; sizeMin?: number }
) {
  const min =
    bounds.sizeMin === undefined ? undefined : formatSizeInput(bounds.sizeMin)
  const max =
    bounds.sizeMax === undefined ? undefined : formatSizeInput(bounds.sizeMax)
  if (min && max) return `${label}: ${min} to ${max}`
  if (min) return `${label}: at least ${min}`
  if (max) return `${label}: at most ${max}`
  return undefined
}

/** Minimum and maximum size inputs that take decimal units such as 20 MB. */
export function SizeRangeFilter({
  errors = {},
  idPrefix,
  onChange,
  value,
}: {
  errors?: { max?: string; min?: string }
  idPrefix: string
  onChange: (value: SizeRangeValue) => void
  value: SizeRangeValue
}) {
  const bounds = [
    { key: "min", label: "At least", placeholder: "500 kB" },
    { key: "max", label: "At most", placeholder: "1.5 GB" },
  ] as const
  return (
    <div className="grid grid-cols-2 gap-3">
      {bounds.map(({ key, label, placeholder }) => {
        const id = `${idPrefix}-${key}`
        const error = errors[key]
        return (
          <Field data-invalid={Boolean(error)} key={key}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
              aria-describedby={error ? `${id}-error` : undefined}
              aria-invalid={Boolean(error) || undefined}
              autoComplete="off"
              id={id}
              onChange={(event) =>
                onChange({ ...value, [key]: event.target.value || undefined })
              }
              placeholder={placeholder}
              value={value[key] ?? ""}
            />
            <FieldError
              errors={error ? [{ message: error }] : []}
              id={`${id}-error`}
            />
          </Field>
        )
      })}
    </div>
  )
}
