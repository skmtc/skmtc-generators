import type { Method } from '@skmtc/core/Method'
import type { OasOperationEntry } from '@skmtc/core/dsl'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { setCustomScalars } from '@skmtc/gen-typescript'
import { setCustomFormats, zodProjections } from '@skmtc/gen-zod'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { BodyMediaTypes } from './OperationBody.ts'
import { SdkCall } from './SdkCall.ts'
import { SdkRequest } from './SdkRequest.ts'

/** The methods an SDK function can send. */
const sdkMethods: readonly Method[] = ['get', 'post', 'put', 'patch', 'delete', 'head']

// A string with the format `binary` is the content of a file: the SDK sends
// it as a part of a form, or as the body itself. gen-zod and gen-typescript
// write a string for it by default, and each keeps its formats in one map
// for the process, so this also changes what they write for another
// generator of the same run. skmtc/skmtc#806 has the change that makes the
// parser decide it.
setCustomFormats({ binary: 'z.file()' })
setCustomScalars({ binary: 'Blob' })

/**
 * Every projection class this generator can insert: its own, and those of
 * gen-zod and gen-typescript, for the schema of a response and
 * the type of `args`. A generator that inserts `SdkRequest` or `SdkCall`
 * spreads this list into its entry's `projections`.
 */
export const sdkProjections: readonly DeclaredProjection[] = [SdkCall, SdkRequest, ...zodProjections]

/**
 * Two functions for each operation, in one file: one that returns its
 * request, and one that sends it and reads the response. The sending
 * function inserts the request function, so the entry inserts only the first.
 */
export const sdkEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: sdkProjections,
  // Structure only: a body, when the operation has one, must have a media type that the SDK can encode.
  isSupported({ operation }) {
    return sdkMethods.includes(operation.method) && new BodyMediaTypes({ operation }).supported
  },
  transform({ context, operation, variant }) {
    context.insert({ projection: SdkCall, operation, variant })
  },
})
