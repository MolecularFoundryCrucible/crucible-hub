export type SignInMethodMarkSource = {
  display_name: string
  is_orcid: boolean
  kind?: "oidc" | "password"
  logo_uri?: string | null
}

export function hubLoginHref(origin: string | null, returnTo?: string) {
  const query = returnTo ? `?${new URLSearchParams({ returnTo })}` : ""
  return `${origin ?? ""}/hub/auth/login${query}`
}
