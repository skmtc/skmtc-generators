import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'

const fetchSettings = setting(
  v.object({
    baseUrl: setting(v.string())
  })
)

export const enrichmentSchema = v.object({
  subject: fetchSettings,
  generator: fetchSettings,
  stack: v.undefined()
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = () => enrichmentSchema
