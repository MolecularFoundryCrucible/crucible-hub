import {
  ColumnMenuIcon,
  MoveColumnDownIcon,
  MoveColumnUpIcon,
} from "@/components/crucible/icons"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { IconButton } from "@/components/ui/icon-button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"

import type { DataTableColumn } from "./columns"
import type { ResolvedColumn } from "./layout"

type TableLayout<TData> = readonly ResolvedColumn<DataTableColumn<TData>>[]

type DataTableColumnMenuProps<TData> = {
  layout: TableLayout<TData>
  omitted?: readonly string[]
  onChange: (
    update: (current: TableLayout<TData>) => TableLayout<TData> | null
  ) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}

function swapListed<TData>(
  current: TableLayout<TData>,
  omitted: readonly string[],
  id: string,
  offset: -1 | 1
): TableLayout<TData> {
  const listed = current
    .map((column, index) => ({ column, index }))
    .filter(
      ({ column }) => column.kind !== "action" && !omitted.includes(column.id)
    )
  const from = listed.findIndex(({ column }) => column.id === id)
  const target = listed[from + offset]
  const source = listed[from]
  if (!source || !target) return current
  const next = [...current]
  next[source.index] = target.column
  next[target.index] = source.column
  return next
}

export function DataTableColumnMenu<TData>({
  layout,
  omitted = [],
  onChange,
  open,
  onOpenChange,
}: DataTableColumnMenuProps<TData>) {
  const listed = layout.filter(
    (column) => column.kind !== "action" && !omitted.includes(column.id)
  )

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <IconButton label="Choose columns" size="icon-xs" variant="ghost">
            <ColumnMenuIcon />
          </IconButton>
        }
      />
      <PopoverContent align="end" className="flex w-64 flex-col gap-2 p-3">
        <PopoverTitle>Columns</PopoverTitle>
        <ul className="flex flex-col gap-1">
          {listed.map((column, index) => (
            <li key={column.id} className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-body">
                <Checkbox
                  checked={!column.hidden}
                  disabled={column.primary === true}
                  onCheckedChange={(checked) =>
                    onChange((current) =>
                      current.map((item) =>
                        item.id === column.id
                          ? {
                              ...item,
                              hidden: !checked,
                              optIn: item.defaultHidden === true && checked,
                            }
                          : item
                      )
                    )
                  }
                />
                <span className="truncate">{column.header}</span>
              </label>
              <IconButton
                disabled={index === 0}
                label={`Move ${column.header} up`}
                onClick={() =>
                  onChange((current) =>
                    swapListed(current, omitted, column.id, -1)
                  )
                }
                size="icon-xs"
                variant="ghost"
              >
                <MoveColumnUpIcon />
              </IconButton>
              <IconButton
                disabled={index === listed.length - 1}
                label={`Move ${column.header} down`}
                onClick={() =>
                  onChange((current) =>
                    swapListed(current, omitted, column.id, 1)
                  )
                }
                size="icon-xs"
                variant="ghost"
              >
                <MoveColumnDownIcon />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button
          onClick={() => onChange(() => null)}
          size="sm"
          variant="outline"
        >
          Reset columns
        </Button>
      </PopoverContent>
    </Popover>
  )
}
