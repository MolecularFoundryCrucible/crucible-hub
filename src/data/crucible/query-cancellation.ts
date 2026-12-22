import { createMiddleware, getGlobalStartContext } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

export const queryCancellationMiddleware = createMiddleware({
  type: "function",
}).server(async ({ next }) => {
  const correlationId = getGlobalStartContext()?.correlationId

  if (!correlationId) {
    throw new Error("Request correlation context is unavailable.")
  }

  // TanStack Start gives server middleware no signal. A write runs to its end
  // even if the browser leaves, because stopping it leaves its outcome unknown.
  const request = getRequest()
  const requestSignal = request.method === "GET" ? request.signal : undefined
  return next({ context: { correlationId, requestSignal } })
})
