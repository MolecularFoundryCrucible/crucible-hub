import { TableHead } from "@/components/ui/table"
import type { TableColumnKind } from "@/components/ui/table"
import type { SortDirection } from "@/data/crucible/collection-query"
import { SortableHeaderButton, sortAria } from "./sortable-header-button"

export function SortableTableHead<TField extends string>({
  active,
  children,
  className,
  direction,
  field,
  kind,
  label,
  onChange,
  preferredDirection,
  ...props
}: Omit<React.ComponentProps<"th">, "onChange"> & {
  active: boolean
  children?: React.ReactNode
  className?: string
  kind?: TableColumnKind
  direction: SortDirection
  field: TField
  label: string
  onChange: (field: TField, direction: SortDirection) => void
  preferredDirection?: SortDirection
}) {
  return (
    <TableHead
      aria-sort={active ? sortAria(direction) : "none"}
      className={className}
      kind={kind}
      {...props}
    >
      <SortableHeaderButton
        active={active}
        className="-ml-2"
        direction={direction}
        label={label}
        onChange={(nextDirection) => onChange(field, nextDirection)}
        preferredDirection={
          preferredDirection ?? (field === "name" ? "asc" : "desc")
        }
      />
      {children}
    </TableHead>
  )
}
