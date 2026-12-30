import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { BloodName } from '@skmtc/lang-blood/BloodName'
import { toBloodIndexBase } from '@skmtc/lang-blood/toBloodIndexBase'
import { toBloodParamsProjectionBase } from '@skmtc/lang-blood/toBloodParamsProjectionBase'
import { toBloodOasOperationProjectionBase } from '@skmtc/lang-blood/toBloodOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { ApiOperation } from './ApiOperation.ts'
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

/** The Blood name of a parameter of the document: `cakeId` is `cake_id`. */
export const toParameterName = (name: string): string => new BloodName(name).toParameter()

/** The attribute of the route of an operation: `http.get`. */
export const toRouteName = (operation: OasOperation): string => `http.${operation.method}`

/** The place of a parameter in a path: `{cake_id}`. */
export const toPlaceholder = (name: string): string => `{${name}}`

/** What says which service it is. */
export type ServiceParams = {
  /** The name of its type: the tag `cakes` gives `CakesApi`. Two tags that give one name are one service. */
  name: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation, variant: string): ServiceParams => ({
  name: new BloodName(`${withVariant(operation.tags[0] ?? DEFAULT_TAG, variant)} api`).toType(),
})

/** The base of a service: one for each tag, in a file of its own. */
export const ApiServiceBase = toBloodIndexBase<ApiOperation, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.name,
  toIdentifierType: () => ({ type: 'service' }),
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(`@/${new BloodName(params.name).toFileName()}.blood`),
})

/** The trait of a type that a URL or a header can hold. */
const PARAMETER_TRAIT = 'http.ParamValue'

/** What says which enum it is. */
export type EnumParameterValueParams = {
  /** The name of the model of the enum: `Flavor`. */
  name: string
}

/**
 * The base of the text form of one enum parameter: an `impl` of the trait
 * for the model of the enum. Every one is in one file.
 */
export const EnumParameterValueBase = toBloodParamsProjectionBase<EnumParameterValueParams>({
  id: denoJson.name,
  toIdentifierName: () => PARAMETER_TRAIT,
  toIdentifierType: ({ params }) => ({ type: 'impl', typeName: params.name }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath('@/parameter_values.blood'),
})

/** The base of one operation of a service. It has no file of its own: the entry inserts it into its service. */
export const ApiOperationBase = toBloodOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The name of the operation, from its method and its path (`GET /cakes/{cakeId}`
  // is `get_cakes_cake_id`). `operationId` is the document author's, and
  // changes without notice.
  toIdentifierName: ({ operation, variant }) =>
    new BloodName(withVariant(toEndpointName(operation), variant)).toParameter(),
  toIdentifierType: () => ({ type: 'fn' }),
})
