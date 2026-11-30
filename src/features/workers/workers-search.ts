import { z } from "zod"

export const workersSearchSchema = z.object({
  status: z.enum(["live"]).optional().catch(undefined),
})
