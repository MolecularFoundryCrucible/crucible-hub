import { createFileRoute } from "@tanstack/react-router"

import { WorkerDeploymentPage } from "@/features/workers/worker-deployment-page"
import { deploymentLabel } from "@/features/workers/worker-kind"
import { hubPageTitle } from "@/lib/page-title"

export const Route = createFileRoute("/_app/admin/workers/$deployment")({
  head: ({ params }) => ({
    meta: [{ title: hubPageTitle(deploymentLabel(params.deployment)) }],
  }),
  component: WorkerDeploymentPage,
})
