const roleOrder = ["viewer", "contributor", "editor", "admin", "owner"]

export function compareNullsLast<T extends string | number>(
  left: T | null,
  right: T | null,
  direction: 1 | -1
) {
  if (left === right) return 0
  if (left === null) return 1
  if (right === null) return -1
  if (typeof left === "number" && typeof right === "number") {
    return (left - right) * direction
  }
  return String(left).localeCompare(String(right)) * direction
}

export function personSortKey(
  person:
    { first_name?: string | null; last_name?: string | null } | null | undefined
) {
  if (!person) return null
  return `${person.last_name ?? ""} ${person.first_name ?? ""}`.toLocaleLowerCase()
}

export function roleRank(role: string | null | undefined) {
  const rank = role ? roleOrder.indexOf(role) : -1
  return rank === -1 ? null : rank
}
