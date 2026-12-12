export type SignInMethodMarkSource = {
  display_name: string
  is_orcid: boolean
  kind?: "oidc" | "password"
  logo_uri?: string | null
}

export function hubLoginHref(
  origin: string | null,
  returnTo?: string,
  provider?: string
) {
  const search = new URLSearchParams({
    ...(returnTo ? { returnTo } : {}),
    ...(provider ? { provider } : {}),
  })
  const query = search.toString()
  return `${origin ?? ""}/hub/auth/login${query ? `?${query}` : ""}`
}

export type HubSignInChoice = {
  href: string
  label: string
  method: SignInMethodMarkSource | null
}

export function hubSignInChoices(
  methods: readonly (SignInMethodMarkSource & { key: string })[] | null,
  origin: string | null,
  returnTo?: string
): HubSignInChoice[] {
  if (methods && methods.length > 1) {
    return methods.map((method) => ({
      href: hubLoginHref(origin, returnTo, method.key),
      label: `Sign in with ${method.display_name}`,
      method,
    }))
  }
  const only = methods?.[0]
  return [
    {
      href: hubLoginHref(origin, returnTo),
      label: only ? `Sign in with ${only.display_name}` : "Sign in",
      method: only ?? null,
    },
  ]
}
