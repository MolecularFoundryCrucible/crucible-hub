import orcidIdUrl from "@/assets/orcid-id.svg"
import { PasswordIcon } from "@/components/crucible/icons"
import type { SignInMethodMarkSource } from "@/data/crucible/hub-login-link"
import { cn } from "@/lib/utils"

export function SignInMethodMark({
  className,
  method,
}: {
  className: string
  method: SignInMethodMarkSource
}) {
  if (method.kind === "password") {
    return <PasswordIcon aria-hidden="true" className={className} />
  }
  const logo = method.logo_uri ?? (method.is_orcid ? orcidIdUrl : null)
  if (logo) {
    return (
      <img
        alt=""
        className={cn("object-contain", className)}
        referrerPolicy="no-referrer"
        src={logo}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-label-compact text-muted-foreground",
        className
      )}
    >
      {method.display_name.charAt(0).toUpperCase()}
    </span>
  )
}
