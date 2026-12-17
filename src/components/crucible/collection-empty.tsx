import type { ReactNode } from "react"

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "@/lib/utils"

export type CollectionEmptyCause = "filters" | "search"

export function CollectionEmpty({
  action,
  cause,
  className,
  description,
  noun,
}: {
  action?: ReactNode
  cause?: CollectionEmptyCause | undefined
  className?: string
  description?: ReactNode
  noun: string
}) {
  const title =
    cause === "filters"
      ? `No ${noun} match these filters`
      : cause === "search"
        ? `No ${noun} match this search`
        : `No ${noun} found`
  const detail =
    description ?? (cause === "filters" ? "Try changing the filters." : null)
  return (
    <Empty className={cn("min-h-state", className)}>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        {detail ? <EmptyDescription>{detail}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  )
}
