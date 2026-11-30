import { createFileRoute } from "@tanstack/react-router"

import { HistoryPreferences } from "@/features/preferences/preferences-page"

export const Route = createFileRoute("/_app/preferences/history")({
  head: () => ({ meta: [{ title: "History preferences | Crucible Hub" }] }),
  component: HistoryPreferences,
})
