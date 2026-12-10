import { StrictMode, startTransition } from "react"
import { hydrateRoot } from "react-dom/client"
import { StartClient } from "@tanstack/react-start/client"

const preloadReloadKey = "hub:preload-reload-at"
const preloadReloadCooldownMs = 30_000

window.addEventListener("vite:preloadError", (event) => {
  const lastReload = Number(window.sessionStorage.getItem(preloadReloadKey))
  if (Date.now() - lastReload < preloadReloadCooldownMs) return
  event.preventDefault()
  window.sessionStorage.setItem(preloadReloadKey, String(Date.now()))
  window.location.reload()
})

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>
  )
})
