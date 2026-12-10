import { createRouter as createTanStackRouter } from "@tanstack/react-router"
import { RouteError } from "@/components/crucible/route-error"
import { createQueryClient } from "@/data/query-client"
import { pageViewTransition } from "@/lib/view-transitions"
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query"
import { routeTree } from "./routeTree.gen"

export function getRouter() {
  const queryClient = createQueryClient()
  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    basepath: "/hub",
    scrollRestoration: true,
    getScrollRestorationKey: (location) =>
      location.state.resourcePreview?.returnKey ??
      location.state.__TSR_key ??
      location.href,
    defaultErrorComponent: RouteError,
    defaultViewTransition: pageViewTransition(),
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultStaleTime: Infinity,
    trailingSlash: "never",
  })

  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
