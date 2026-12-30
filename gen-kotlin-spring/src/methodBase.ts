/**
 * Identity of the three methods an operation gives. Each one has no file
 * of its own: the entry inserts it into an Index, and its file is the file
 * of that Index. The three share one name, `toMethodName`.
 */
import { toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toMethodName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The base of an abstract `fun` on `interface <Tag>Service`. */
export const SpringServiceMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' })
})

/** The base of a delegating `fun` on `class <Tag>Controller`. */
export const SpringControllerMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' })
})

/** The base of an `override fun` on `class Default<Tag>Service`. */
export const SpringImplementationMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'override-fun' })
})
