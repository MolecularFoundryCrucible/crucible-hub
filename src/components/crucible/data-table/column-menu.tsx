import { useEffect, useId, useRef, useState } from "react"
import type { KeyboardEvent } from "react"

import { ColumnMenuIcon, ReorderHandleIcon } from "@/components/crucible/icons"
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
import { beginListDrag } from "./list-drag"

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
  const hintId = useId()

  const ids = movable.map((column) => column.id)
  const stopDrag = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => stopDrag.current?.(), [])
  const [announcement, setAnnouncement] = useState("")

  function moveByKey(
    event: KeyboardEvent<HTMLButtonElement>,
    column: (typeof listed)[number]
  ) {
    const offset =
      event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
    if (!offset) return
    event.preventDefault()
    const index = ids.indexOf(column.id) + offset
    if (index < 0 || index >= ids.length) return
    onChange((current) => moveListed(current, omitted, column.id, offset))
    setAnnouncement(
      `${column.header} moved to position ${index + 2} of ${listed.length}`
    )
  }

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
        className="data-table-menu flex w-56 flex-col gap-2 p-2"
      >
        <PopoverTitle className="px-2 pt-1">Columns</PopoverTitle>
        <ul className="data-table-menu-list flex flex-col">
          {listed.map((column) => (
            <li
              key={column.id}
              className="data-table-menu-item flex h-8 items-center gap-1 rounded-md pr-2 hover:bg-muted/60"
              data-list-item={column.id}
            >
              {column.primary ? (
                <span aria-hidden="true" className="size-6 shrink-0" />
              ) : (
                <IconButton
                  aria-describedby={hintId}
                  label={`Reorder ${column.header}`}
                  className="data-table-menu-handle shrink-0"
                  onKeyDown={(event) => moveByKey(event, column)}
                  onPointerDown={(event) => {
                    if (event.button !== 0) return
                    const item = event.currentTarget.closest("li")
                    if (!item) return
                    stopDrag.current?.()
                    stopDrag.current = beginListDrag(
                      event,
                      item,
                      column.id,
                      ids,
                      (id, targetId, side) =>
                        onChange((current) =>
                          moveColumn(current, id, targetId, side)
                        )
                    )
                  }}
                  size="icon-xs"
                  tooltip="Drag to reorder"
                  variant="ghost"
                >
                  <ReorderHandleIcon aria-hidden="true" />
                </IconButton>
              )}
              <label className="flex h-full min-w-0 flex-1 items-center gap-2 text-body">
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
            </li>
          ))}
        </ul>
        <p className="sr-only" id={hintId}>
          Drag, or press the up and down arrow keys, to move the column.
        </p>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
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
