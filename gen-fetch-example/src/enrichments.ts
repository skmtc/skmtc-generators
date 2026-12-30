import * as v from 'valibot'
import type { Enrichments } from '@skmtc/core/Enrichments'
import type { Maybe } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'

type FetchSettings = Maybe<{ baseUrl: Maybe<string> }>

const fetchSettings: v.GenericSchema<unknown, FetchSettings> = setting(
  v.object({
    baseUrl: setting(
      v.pipe(
        v.string(),
        v.description(
          'The URL in front of the path of the operation in each `fetch` call. A value for one operation replaces the value for the generator. The default is no base URL: the call uses the path alone.'
        )
      )
    )
  })
)

export type EnrichmentSchema = Enrichments<FetchSettings, FetchSettings>

export const enrichmentSchema: v.GenericSchema<unknown, EnrichmentSchema> = v.object({
  subject: fetchSettings,
  generator: fetchSettings,
  stack: v.undefined()
})

export const toEnrichmentSchema = (): v.GenericSchema<unknown, EnrichmentSchema> => enrichmentSchema
