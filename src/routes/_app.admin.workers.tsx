import { createFileRoute } from "@tanstack/react-router"

import { WorkersPage } from "@/features/workers/workers-page"
import { workersSearchSchema } from "@/features/workers/workers-search"

export const Route = createFileRoute("/_app/admin/workers")({
  validateSearch: workersSearchSchema,
  head: () => ({ meta: [{ title: "Ingestion workers | Crucible Hub" }] }),
  component: WorkersPage,
})
