import type { ComponentProps, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { InputGroupButton } from "@/components/ui/input-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type IconButtonSize =
  "icon" | "icon-xs" | "icon-sm" | "icon-circle" | "table-action"

function IconButton({
  inputGroup = false,
  label,
  size = "icon",
  tooltip,
  tooltipProps,
  ...props
}: Omit<ComponentProps<typeof Button>, "aria-label" | "size"> & {
  /** Uses the input group's button style, for actions inside an input. */
  inputGroup?: boolean
  label: string
  size?: IconButtonSize
  tooltip?: ReactNode
  tooltipProps?: Omit<ComponentProps<typeof TooltipContent>, "children">
}) {
  const button = inputGroup ? (
    <InputGroupButton
      aria-label={label}
      size={size as "icon-xs" | "icon-sm"}
      {...props}
    />
  ) : (
    <Button aria-label={label} size={size} {...props} />
  )
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent {...tooltipProps}>{tooltip ?? label}</TooltipContent>
    </Tooltip>
  )
}

export { IconButton }
