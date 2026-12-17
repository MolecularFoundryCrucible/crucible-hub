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
import { moveColumn } from "./layout"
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

function moveListed<TData>(
  current: TableLayout<TData>,
  omitted: readonly string[],
  id: string,
  offset: -1 | 1
): TableLayout<TData> {
  const listed = current.filter(
    (column) => column.kind !== "action" && !omitted.includes(column.id)
  )
  const from = listed.findIndex((column) => column.id === id)
  const target = listed[from + offset]
  if (!target) return current
  return moveColumn(current, id, target.id, offset < 0 ? "before" : "after")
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
  const movable = listed.filter((column) => !column.primary)

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <IconButton label="Choose columns" size="icon-xs" variant="ghost">
            <ColumnMenuIcon />
          </IconButton>
        }
      />
      <PopoverContent
        align="end"
        className="data-table-menu flex w-64 flex-col gap-2 p-3"
      >
        <PopoverTitle>Columns</PopoverTitle>
        <ul className="flex flex-col gap-1">
          {listed.map((column) => (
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
                            }
                          : item
                      )
                    )
                  }
                />
                <span className="truncate">{column.header}</span>
              </label>
              {column.primary ? null : (
                <>
                  <IconButton
                    disabled={column.id === movable[0]?.id}
                    label={`Move ${column.header} up`}
                    onClick={() =>
                      onChange((current) =>
                        moveListed(current, omitted, column.id, -1)
                      )
                    }
                    size="icon-xs"
                    variant="ghost"
                  >
                    <MoveColumnUpIcon />
                  </IconButton>
                  <IconButton
                    disabled={column.id === movable.at(-1)?.id}
                    label={`Move ${column.header} down`}
                    onClick={() =>
                      onChange((current) =>
                        moveListed(current, omitted, column.id, 1)
                      )
                    }
                    size="icon-xs"
                    variant="ghost"
                  >
                    <MoveColumnDownIcon />
                  </IconButton>
                </>
              )}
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
