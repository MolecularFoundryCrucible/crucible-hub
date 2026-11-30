import { createFileRoute } from "@tanstack/react-router"

import { BrowsingPreferences } from "@/features/preferences/preferences-page"

export const Route = createFileRoute("/_app/preferences/browsing")({
  head: () => ({ meta: [{ title: "Browsing preferences | Crucible Hub" }] }),
  component: BrowsingPreferences,
})
