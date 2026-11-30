import { Outlet, createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute(
  "/_app/instruments/$instrumentMfid/manage"
)({
  loader: async ({ parentMatchPromise }) =>
    (await parentMatchPromise).loaderData,
  component: Outlet,
})
