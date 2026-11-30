/**
 * Identity of the three methods an operation gives. Each one is a member of
 * an Index, so it states `toIndex` and no path: its file is the file of its
 * Index. The three share one name, `toMethodName`.
 */
import { toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toMethodName } from './base.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { SpringControllerClass } from './SpringControllerClass.ts'
import { SpringServiceImplementationClass } from './SpringServiceImplementation.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The base of an abstract `fun` on `interface <Tag>Service`. */
export const SpringServiceMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' }),
  toIndex: () => SpringServiceInterface,
  toEnrichmentSchema
})

/** The base of a delegating `fun` on `class <Tag>Controller`. */
export const SpringControllerMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' }),
  toIndex: () => SpringControllerClass,
  toEnrichmentSchema
})

/** The base of an `override fun` on `class Default<Tag>Service`. */
export const SpringImplementationMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'override-fun' }),
  toIndex: () => SpringServiceImplementationClass,
  toEnrichmentSchema
})
