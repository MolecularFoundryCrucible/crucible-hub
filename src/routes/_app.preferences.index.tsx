import { createFileRoute } from "@tanstack/react-router"

import { GeneralPreferences } from "@/features/preferences/preferences-page"

export const Route = createFileRoute("/_app/preferences/")({
  component: GeneralPreferences,
})
