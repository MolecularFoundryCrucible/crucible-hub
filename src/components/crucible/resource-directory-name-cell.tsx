import { ResourceIdentity } from "@/components/crucible/resource-identity"
import { ResourceNameLink } from "@/components/crucible/resource-name-link"
import { TableCell } from "@/components/ui/table"

type DirectoryResourceKind = "instrument" | "project"

type DirectoryNameProps = {
  identifier?: string | null
  kind: DirectoryResourceKind
  mfid: string
  name: string
}

export function ResourceDirectoryName({
  identifier,
  kind,
  mfid,
  name,
}: DirectoryNameProps) {
  return (
    <ResourceIdentity
      context={identifier && identifier !== name ? identifier : null}
      kind={kind}
      name={name}
      nameContent={<ResourceNameLink kind={kind} mfid={mfid} name={name} />}
      presentation="collection"
    />
  )
}

export function ResourceDirectoryNameCell(props: DirectoryNameProps) {
  return (
    <TableCell className="resource-directory-name">
      <ResourceDirectoryName {...props} />
    </TableCell>
  )
}
