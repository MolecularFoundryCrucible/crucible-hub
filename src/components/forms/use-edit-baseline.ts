import { useState } from "react"

/**
 * The record as it was when editing began. Forms compare against it, so a
 * refresh during editing does not turn someone else's change into an edit.
 */
export function useEditBaseline<T>(record: T, editing = true): T {
  const [baseline, setBaseline] = useState(record)
  if (!editing && baseline !== record) setBaseline(record)
  return editing ? baseline : record
}
