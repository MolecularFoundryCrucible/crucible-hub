import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import {
  datasetFacetFields,
  facetApiQuery,
  instrumentFacetFields,
  projectFacetFields,
  sampleFacetFields,
} from "./facet-fields"
import type { FacetFieldTable } from "./facet-fields"

type Parameter = {
  name: string
  schema?: {
    anyOf?: { items?: { $ref?: string }; maxItems?: number; type?: string }[]
  }
}

const contract = JSON.parse(
  readFileSync("contracts/crucible-api.json", "utf8")
) as {
  components: { schemas: Record<string, { enum?: string[] }> }
  paths: Record<string, { get: { parameters: Parameter[] } }>
}

describe("facet field tables", () => {
  it.each([
    ["/samples", sampleFacetFields],
    ["/datasets", datasetFacetFields],
    ["/instruments", instrumentFacetFields],
    ["/projects", projectFacetFields],
  ] as [string, FacetFieldTable][])(
    "match the repeatable filters and limits of %s",
    (path, table) => {
      for (const listPath of [path, `${path}/facets`]) {
        const parameters = new Map(
          contract.paths[listPath]!.get.parameters.map((parameter) => [
            parameter.name,
            parameter,
          ])
        )
        for (const spec of Object.values(table)) {
          const array = parameters
            .get(spec.api)
            ?.schema?.anyOf?.find((option) => option.type === "array")
          expect(array?.maxItems, `${listPath} ${spec.api}`).toBe(spec.max)
          const itemSchema = array?.items?.$ref?.split("/").at(-1)
          expect(spec.options, `${listPath} ${spec.api}`).toEqual(
            itemSchema
              ? contract.components.schemas[itemSchema]?.enum
              : undefined
          )
          if (spec.nullApi) {
            expect(parameters.has(spec.nullApi), spec.nullApi).toBe(true)
          }
        }
      }
    }
  )

  it("sends several values ORed with the unset bucket", () => {
    expect(
      facetApiQuery(datasetFacetFields, {
        measurement: { unset: true, values: ["xrd", "sem", "xrd"] },
        sessionName: { unset: false, values: [] },
      })
    ).toEqual({ measurement: ["sem", "xrd"], measurement_is_null: true })
  })
})
