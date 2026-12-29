import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { BloodName } from '@skmtc/lang-blood/BloodName'
import { toBloodOasOperationIndexBase } from '@skmtc/lang-blood/toBloodOasOperationIndexBase'
import { toBloodOasOperationProjectionBase } from '@skmtc/lang-blood/toBloodOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { ApiService } from './ApiService.ts'
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Blood namespace that
// holds the SDK. The models of `@skmtc/gen-blood-json` are in it too,
// because a Blood file reads a name of its own namespace with no path.

/** The tag of an operation that has none. */
const DEFAULT_TAG = 'default'

/** The parameter that holds the request body. */
export const BODY_PARAMETER = 'body'

/** The parameter that holds the media type of a body that is not `application/json`. */
export const CONTENT_TYPE_PARAMETER = 'content_type'

/** The names that a parameter of the document cannot have. */
export const RESERVED_PARAMETERS: readonly string[] = [BODY_PARAMETER, CONTENT_TYPE_PARAMETER]

/**
 * The file that says how each enum of the document is written in a URL or a
 * header, with the suffix that the engine gives to the file of a service.
 */
export const toParameterValuesPath = (context: GenerateContextType): string =>
  applyGeneratedSuffix(
    '@/parameter_values.blood',
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The Blood name of a parameter of the document: `cakeId` is `cake_id`. */
export const toParameterName = (name: string): string => new BloodName(name).toParameter()

/** The attribute of the route of an operation: `http.get`. */
export const toRouteName = (operation: OasOperation): string => `http.${operation.method}`

/** The place of a parameter in a path: `{cake_id}`. */
export const toPlaceholder = (name: string): string => `{${name}}`

/** The name of the service of an operation: the tag `cakes` gives `cakes api`. */
const toServiceName = (operation: OasOperation, variant: string): BloodName =>
  new BloodName(`${withVariant(operation.tags[0] ?? DEFAULT_TAG, variant)} api`)

/** The base of a service: one for each tag, in a file of its own. */
export const ApiServiceBase = toBloodOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toServiceName(operation, variant).toType(),
  toIdentifierType: () => ({ type: 'service' }),
  toExportPath: ({ operation, variant }) =>
    `@/${toServiceName(operation, variant).toFileName()}.blood`,
})

/**
 * The base of one operation of a service.
 *
 * `ApiService.ts` and this file import each other. `toIndex` reads
 * `ApiService` only when the engine builds an operation, but `ApiService`
 * extends `ApiServiceBase` when its file loads. So `ApiService.ts` must load
 * before this file: `src/mod.ts` imports it first.
 */
export const ApiOperationBase = toBloodOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The name of the operation, from its method and its path (`GET /cakes/{cakeId}`
  // is `get_cakes_cake_id`). `operationId` is the document author's, and
  // changes without notice.
  toIdentifierName: ({ operation, variant }) =>
    new BloodName(withVariant(toEndpointName(operation), variant)).toParameter(),
  toIdentifierType: () => ({ type: 'fn' }),
  toIndex: () => ApiService,
})
