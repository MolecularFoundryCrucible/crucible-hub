import { Link } from "@tanstack/react-router"

import { CollectionEmpty } from "@/components/crucible/collection-empty"
import { CollectionPageNavigation } from "@/components/crucible/collection-page-navigation"
import { CollectionPagination } from "@/components/crucible/collection-pagination"
import { PendingRegion } from "@/components/crucible/pending-region"
import { ResourceCollectionTable } from "@/components/crucible/resource-collection-table"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { WorkspaceDataset } from "@/data/crucible/workspace-source"
import type {
  ResourceSort,
  SortDirection,
} from "@/data/crucible/collection-query"

export function InstrumentDatasetCollection({
  cursor,
  direction,
  filtered,
  hasNextPage,
  instrumentMfid,
  isPaginationDisabled,
  isLoadingMore,
  items,
  loadMoreError,
  onLoadMore,
  onSort,
  sort,
  total,
  updating,
}: {
  cursor: string | undefined
  direction: SortDirection
  filtered: boolean
  hasNextPage: boolean
  instrumentMfid: string
  isPaginationDisabled: boolean
  isLoadingMore: boolean
  items: readonly WorkspaceDataset[]
  loadMoreError: boolean
  onLoadMore: () => void
  onSort: (sort: ResourceSort, direction: SortDirection) => void
  sort?: ResourceSort
  total: number | null
  updating: boolean
}) {
  return (
    <>
      <PendingRegion pending={updating} render={<Card />}>
        <CardContent className="px-0">
          <ResourceCollectionTable
            ariaLabel="Instrument datasets"
            empty={
              <CollectionEmpty
                cause={filtered ? "filters" : undefined}
                description={
                  filtered
                    ? undefined
                    : "No accessible datasets are assigned to this instrument."
                }
                noun="datasets"
              />
            }
            direction={direction}
            items={items}
            kind="dataset"
            omitInstrumentColumn
            onSort={onSort}
            showSubtypeColumn
            sort={sort}
            subtypeVisibility="compact"
          />
        </CardContent>
      </PendingRegion>

      <CollectionPageNavigation
        label="Instrument dataset pages"
        previous={
          cursor ? (
            <Link
              className={buttonVariants({ variant: "outline" })}
              params={{ instrumentMfid }}
              search={(previous) => ({ ...previous, cursor: undefined })}
              to="/instruments/$instrumentMfid"
            >
              First datasets
            </Link>
          ) : undefined
        }
      />
      <CollectionPagination
        disabled={isPaginationDisabled}
        hasNextPage={hasNextPage}
        isError={loadMoreError}
        isLoading={isLoadingMore}
        label="datasets"
        loaded={items.length}
        onLoadMore={onLoadMore}
        total={total}
      />
    </>
  )
}
