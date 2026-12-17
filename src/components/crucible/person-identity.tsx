import type { ReactNode } from "react"

import { MfidValue } from "@/components/crucible/mfid-value"
import { PrincipalTypeIcon } from "@/components/crucible/resource-type-icon"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { TruncatedText } from "@/components/ui/truncation-tooltip"
import { cn } from "@/lib/utils"
import { formatUsername } from "@/lib/username"

type PersonIdentityPresentation = "avatar" | "collection" | "inline" | "stacked"
type PersonIdentityVariant = PersonIdentityPresentation | "tooltip"
type PersonNameStyle = "abbreviated" | "full"
type PersonIdentitySize = "default" | "lg" | "sm"

export type PersonIdentityProfile = {
  context?: string | null
  first_name?: string | null
  is_service_account?: boolean | null
  last_name?: string | null
  name?: string | null
  orcid?: string | null
  orcid_verified?: boolean | null
  unique_id: string
  username?: string | null
}

export function personDisplayName(
  person: PersonIdentityProfile,
  style: PersonNameStyle = "full"
) {
  const firstName = person.first_name?.trim() ?? ""
  const lastName = person.last_name?.trim() ?? ""
  if (style === "abbreviated" && firstName && lastName) {
    return `${firstName.charAt(0)}. ${lastName}`
  }
  const structuredName = [firstName, lastName].filter(Boolean).join(" ")
  return (
    structuredName ||
    person.name?.trim() ||
    formatUsername(person.username ?? person.context, "raw") ||
    person.unique_id
  )
}

export function personIsServiceAccount(person: PersonIdentityProfile) {
  return person.is_service_account === true
}

export function PersonIdentity({
  className,
  detailsClassName,
  nameContent,
  nameStyle = "full",
  person,
  presentation = "inline",
  size = "default",
}: {
  className?: string
  detailsClassName?: string
  nameContent?: ReactNode
  nameStyle?: PersonNameStyle
  person: PersonIdentityProfile
  presentation?: PersonIdentityVariant
  size?: PersonIdentitySize
}) {
  const name = personDisplayName(person, nameStyle)
  const username = formatUsername(person.username ?? person.context, "handle")
  const isServiceAccount = personIsServiceAccount(person)

  if (presentation === "collection") {
    return (
      <TruncatedText
        className={cn(
          "block truncate text-body [&>*]:block [&>*]:truncate",
          className
        )}
        label={nameContent ? null : name}
      >
        {nameContent ?? name}
      </TruncatedText>
    )
  }

  if (presentation === "inline") {
    return (
      <span className={cn("text-label break-words", className)}>
        {nameContent ?? name}
      </span>
    )
  }

  const avatar = <PersonAvatar person={person} size={size} />

  if (presentation === "tooltip") {
    return (
      <span className={cn("grid min-w-0", className)}>
        <span className="flex min-w-0 items-start gap-3">
          {avatar}
          <span className="grid min-w-0 text-left">
            <span className="truncate text-label">{name}</span>
            <PersonSecondaryLine
              isServiceAccount={isServiceAccount}
              username={username}
            />
          </span>
        </span>
        <MfidValue
          className="mt-2"
          presentation="supporting"
          value={person.unique_id}
        />
      </span>
    )
  }

  const details = (
    <span className={cn("grid min-w-0 text-left", detailsClassName)}>
      <span
        className={cn(
          "truncate",
          size === "lg" ? "text-title-section" : "text-label"
        )}
      >
        {nameContent ?? name}
      </span>
      <PersonSecondaryLine
        hideUsername={
          !isServiceAccount && name === username && Boolean(username)
        }
        isServiceAccount={isServiceAccount}
        username={username}
      />
    </span>
  )

  if (presentation === "stacked") {
    return <span className={cn("block min-w-0", className)}>{details}</span>
  }

  return (
    <span
      className={cn(
        "flex min-w-0 items-center",
        size === "sm" ? "gap-2" : "gap-3",
        className
      )}
    >
      {avatar}
      {details}
    </span>
  )
}

export function PersonAvatar({
  person,
  size = "default",
}: {
  person: PersonIdentityProfile
  size?: PersonIdentitySize
}) {
  const isServiceAccount = personIsServiceAccount(person)
  return (
    <Avatar size={size}>
      <AvatarFallback
        className={cn(
          "ring-2",
          isServiceAccount
            ? "bg-muted text-foreground ring-(--resource-service-account)"
            : "bg-muted text-foreground ring-(--resource-person)"
        )}
        data-account-type={isServiceAccount ? "service-account" : "person"}
      >
        {personInitials(person)}
      </AvatarFallback>
    </Avatar>
  )
}

function PersonSecondaryLine({
  hideUsername = false,
  isServiceAccount,
  username,
}: {
  hideUsername?: boolean
  isServiceAccount: boolean
  username: string
}) {
  const showUsername = !hideUsername
  return (
    <span className="flex min-w-0 items-center gap-1 text-supporting text-muted-foreground">
      {showUsername ? (
        <>
          <span className="truncate">{username || "No username"}</span>
          <span aria-hidden="true">·</span>
        </>
      ) : null}
      <PrincipalTypeIcon
        label={isServiceAccount ? "Service account" : "Person"}
        type={isServiceAccount ? "service_account" : "user"}
      />
    </span>
  )
}

function personInitials(person: PersonIdentityProfile) {
  const firstName = person.first_name?.trim()
  const lastName = person.last_name?.trim()
  if (firstName || lastName) {
    return `${firstName?.charAt(0) ?? ""}${lastName?.charAt(0) ?? ""}`.toUpperCase()
  }
  const words = personDisplayName(person).split(/\s+/)
  return `${words.at(0)?.charAt(0) ?? ""}${words.at(-1)?.charAt(0) ?? ""}`.toUpperCase()
}

export type { PersonIdentityPresentation, PersonIdentitySize, PersonNameStyle }
