import { useEffect, useRef } from "react"

import { useTheme } from "@/components/theme-provider"
import type { ThemePreference } from "@/data/crucible/preferences"

import { useAccountPreferences } from "./use-account-preferences"

export function useThemePreference() {
  const { setTheme, theme } = useTheme()
  const { update } = useAccountPreferences()
  return {
    theme,
    setTheme: (next: ThemePreference) => {
      setTheme(next)
      update({ theme: next })
    },
  }
}

export function AccountThemeSync() {
  const { preferences } = useAccountPreferences()
  const { setTheme, theme } = useTheme()
  const saved = preferences.theme
  const applied = useRef<ThemePreference>(undefined)

  useEffect(() => {
    if (!saved || saved === applied.current) return
    applied.current = saved
    if (saved !== theme) setTheme(saved)
  }, [saved, setTheme, theme])

  return null
}
