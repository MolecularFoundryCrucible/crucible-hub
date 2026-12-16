import { ResourceIdentity } from "@/components/crucible/resource-identity"
import { ResourceNameLink } from "@/components/crucible/resource-name-link"
import { cn } from "@/lib/utils"

type CollectionResourceKind = "dataset" | "sample"
type SubtypeVisibility = "always" | "compact"

export function ResourceCollectionNameCell({
  kind,
  mfid,
  name,
  subtype,
  subtypeVisibility,
}: {
  kind: CollectionResourceKind
  mfid: string
  name: string
  subtype: string
  subtypeVisibility: SubtypeVisibility
}) {
  return (
    <ResourceIdentity
      className={cn(
        subtypeVisibility === "compact" && "resource-collection-subtype-compact"
      )}
      context={subtype}
      kind={kind}
      name={name}
      nameContent={
        <ResourceNameLink
          kind={kind}
          mfid={mfid}
          name={name}
          navigation="preview"
        />
      }
      presentation="collection"
    />
  )
}
