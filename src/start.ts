import {
  createCsrfMiddleware,
  createMiddleware,
  createServerOnlyFn,
  createStart,
} from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"

const hubAuth = createServerOnlyFn(
  () => import("./server/crucible/hub-auth.server")
)
const hubAuthConfig = createServerOnlyFn(
  () => import("./server/crucible/hub-auth-config.server")
)

const correlationMiddleware = createMiddleware().server(async ({ next }) => {
  const correlationId = crypto.randomUUID()
  setResponseHeader("X-Correlation-ID", correlationId)
  return next({ context: { correlationId } })
})
const csrfMiddleware = createCsrfMiddleware({
  filter: ({ request }) => !["GET", "HEAD", "OPTIONS"].includes(request.method),
  origin: async (origin, { request }) => {
    if (process.env.HUB_DATA_SOURCE === "hub-auth") {
      const { hubAuthPublicOrigin } = await hubAuthConfig()
      return origin === hubAuthPublicOrigin()
    }
    return origin === new URL(request.url).origin
  },
})
const sessionMiddleware = createMiddleware().server(async ({ next }) => {
  const { withHubAuthRequest } = await hubAuth()
  return withHubAuthRequest(next)
})
const securityHeadersMiddleware = createMiddleware().server(
  async ({ next }) => {
    setResponseHeader(
      "Content-Security-Policy",
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'"
    )
    setResponseHeader("X-Frame-Options", "DENY")
    setResponseHeader("X-Content-Type-Options", "nosniff")
    const result = await next()
    // Routes such as the sign-in callback set a stricter policy that must win.
    if (!result.response.headers.has("Referrer-Policy")) {
      result.response.headers.set("Referrer-Policy", "same-origin")
    }
    return result
  }
)
const privateDocumentMiddleware = createMiddleware().server(
  async ({ next }) => {
    const result = await next()
    if (
      process.env.HUB_DATA_SOURCE === "hub-auth" &&
      result.response.headers.get("content-type")?.includes("text/html")
    ) {
      result.response.headers.set("Cache-Control", "private, no-store")
    }
    return result
  }
)

export const startInstance = createStart(() => ({
  requestMiddleware: [
    securityHeadersMiddleware,
    correlationMiddleware,
    csrfMiddleware,
    privateDocumentMiddleware,
    sessionMiddleware,
  ],
}))
