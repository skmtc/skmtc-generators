import * as v from 'valibot'
import type { Enrichments } from '@skmtc/core/Enrichments'
import type { Maybe } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'

type FetchSettings = Maybe<{ baseUrl: Maybe<string> }>

const fetchSettings: v.GenericSchema<unknown, FetchSettings> = setting(
  v.object({
    baseUrl: setting(v.string())
  })
)

export type EnrichmentSchema = Enrichments<FetchSettings, FetchSettings>

export const enrichmentSchema: v.GenericSchema<unknown, EnrichmentSchema> = v.object({
  subject: fetchSettings,
  generator: fetchSettings,
  stack: v.undefined()
})

export const toEnrichmentSchema = (): v.GenericSchema<unknown, EnrichmentSchema> => enrichmentSchema
