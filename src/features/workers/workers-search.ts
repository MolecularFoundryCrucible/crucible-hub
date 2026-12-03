import { z } from "zod"

export const workersSearchSchema = z.object({
  kind: z.enum(["postprocessing"]).optional().catch(undefined),
  status: z.enum(["live"]).optional().catch(undefined),
})
