import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { rsSerdeProjections } from '@skmtc/gen-rust-serde'
import denoJson from '../deno.json' with { type: 'json' }
// The first file of the generator to load: `base.ts` and `ClientMethods.ts`
// import each other, and `ClientMethods.ts` must load first (see
// `ClientMethodBase` in `base.ts`).
import './ClientMethods.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ClientMethod } from './ClientMethod.ts'

// gen-rust-serde's are here because the type of a parameter, of a body
// and of a response is rendered with `toRsSerdeType`.
export const rsReqwestProjections: readonly DeclaredProjection[] = [
  ClientMethod,
  ...rsSerdeProjections,
]

export const rsReqwestEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rsReqwestProjections,
  // Each operation gives a method of the client.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ClientMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
