import { capitalize, camelCase, decapitalize } from '@skmtc/core'
import type { GenerateContextType, OasOperation, Stringable } from '@skmtc/core'
import { KtAnnotation, register, sanitizePropertyName } from '@skmtc/lang-kotlin'
import { toKotlinValue } from '@skmtc/gen-kotlin-jackson'
import { type SpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import type { EnrichmentSchema } from './enrichments.ts'

/**
 * A wire parameter name as a Kotlin one: `Api-Version` → `apiVersion`.
 *
 * `camelCase` joins the segments but leaves the first one's case alone, which
 * only shows on names that start capitalised — headers, mostly, since paths
 * and query strings are lowercase by convention.
 */
const toParameterName = (name: string): string => {
  return sanitizePropertyName(decapitalize(camelCase(name)))
}

/**
 * Header parameters the OpenAPI Parameter Object says SHALL be ignored:
 * `Accept` and `Content-Type` are governed by the operation's content, and
 * `Authorization` by `securitySchemes`. Documents declare them anyway — a
 * header named there is still not bound.
 *
 * Compared case-insensitively, since HTTP header names are.
 */
const IGNORED_HEADERS = new Set(['accept', 'content-type', 'authorization'])

/** One operation input, resolved against ONE destination file. */
export type OperationParameter = {
  name: string
  type: Stringable
  optional: boolean
  /** The binding annotation — absent when the caller asked for none. */
  binding: KtAnnotation | undefined
}

type ToOperationParametersArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
  withBindings: boolean
}

/**
 * Path params, then query params, then header params, then the request body —
 * the order the generated signatures carry.
 *
 * Called ONCE PER DESTINATION FILE. A type snippet registers its imports
 * against the path it was built for, so the implementation file cannot
 * reuse the API file's snippets: it would render type names whose
 * imports live in the other file. The second walk is cheap — the model
 * peer's cache returns the same definitions — and it is what stitches
 * the DTO imports into the implementation.
 *
 * `withBindings: false` skips the `@PathVariable`/`@RequestParam`/
 * `@RequestBody` annotations, which would otherwise register Spring web
 * imports into a file that has no use for them.
 */
export const toOperationParameters = (
  { context, operation, destinationPath, withBindings }: ToOperationParametersArgs
): OperationParameter[] => {
  const toBinding = (name: string, args?: string[]): KtAnnotation | undefined => {
    return withBindings
      ? new KtAnnotation({
          context,
          destinationPath,
          name,
          packageName: WEB_BIND_ANNOTATION_PACKAGE,
          args
        })
      : undefined
  }

  const parameters: OperationParameter[] = []

  for (const parameter of operation.toParams(['path'])) {
    parameters.push({
      name: toParameterName(parameter.name),
      type: toKotlinValue({
        schema: parameter.toSchema(),
        destinationPath,
        required: true,
        context
      }),
      optional: false,
      binding: toBinding('PathVariable', [`"${parameter.name}"`])
    })
  }

  for (const parameter of operation.toParams(['query'])) {
    const required = parameter.required ?? false

    parameters.push({
      name: toParameterName(parameter.name),
      type: toKotlinValue({
        schema: parameter.toSchema(),
        destinationPath,
        required,
        context
      }),
      optional: !required,
      binding: toBinding('RequestParam', [`"${parameter.name}"`])
    })
  }

  for (const parameter of operation.toParams(['header'])) {
    if (IGNORED_HEADERS.has(parameter.name.toLowerCase())) {
      continue
    }

    const required = parameter.required ?? false

    parameters.push({
      name: toParameterName(parameter.name),
      type: toKotlinValue({
        schema: parameter.toSchema(),
        destinationPath,
        required,
        context
      }),
      optional: !required,
      binding: toBinding('RequestHeader', [`"${parameter.name}"`])
    })
  }

  const body = operation.toRequestBody(({ schema, requestBody }) => ({
    schema,
    required: requestBody.required
  }))

  if (body) {
    const required = body.required ?? false

    parameters.push({
      name: 'body',
      type: toKotlinValue({
        schema: body.schema,
        destinationPath,
        required,
        context
      }),
      optional: !required,
      binding: toBinding('RequestBody')
    })
  }

  return parameters
}

type ToReturnTypeArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

/** The lowest-2xx JSON body, or nothing (Kotlin's implicit `Unit`). */
export const toReturnType = (
  { context, operation, destinationPath }: ToReturnTypeArgs
): Stringable | undefined => {
  const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

  return responseSchema
    ? toKotlinValue({ schema: responseSchema, destinationPath, required: true, context })
    : undefined
}

type ToMappingAnnotationArgs = {
  context: GenerateContextType
  destinationPath: string
  method: SpringMethod
  path: string
}

/**
 * The Spring mapping annotation for an HTTP method — a self-registering
 * `KtAnnotation` (its own import rides `packageName`). The OAS path goes
 * in verbatim — `{id}` is already Spring's template syntax, and any
 * `routePrefix` rides the class-level `@RequestMapping` instead.
 */
export const toMappingAnnotation = (
  { context, destinationPath, method, path }: ToMappingAnnotationArgs
): KtAnnotation => {
  const toAnnotation = (name: string, args: string[]): KtAnnotation => {
    return new KtAnnotation({
      context,
      destinationPath,
      name,
      packageName: WEB_BIND_ANNOTATION_PACKAGE,
      args
    })
  }

  switch (method) {
    case 'get':
      return toAnnotation('GetMapping', [`"${path}"`])
    case 'post':
      return toAnnotation('PostMapping', [`"${path}"`])
    case 'put':
      return toAnnotation('PutMapping', [`"${path}"`])
    case 'patch':
      return toAnnotation('PatchMapping', [`"${path}"`])
    case 'delete':
      return toAnnotation('DeleteMapping', [`"${path}"`])
    case 'head':
    case 'options':
    case 'trace':
      // `RequestMethod` appears as an ARGUMENT symbol, not the
      // annotation's own name, so its import is registered here rather
      // than by the annotation leaf.
      register(context, {
        imports: { [WEB_BIND_ANNOTATION_PACKAGE]: ['RequestMethod'] },
        destinationPath
      })

      return toAnnotation('RequestMapping', [
        `method = [RequestMethod.${method.toUpperCase()}]`,
        `path = ["${path}"]`
      ])
    default: {
      const _exhaustive: never = method
      throw new Error(`Unhandled method: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

/**
 * The non-default success statuses a generated controller declares via
 * `@ResponseStatus` (decision 6): 200 is Spring's default and renders
 * nothing; anything outside the named map is omitted.
 */
export const toResponseStatusName = (code: string | undefined): string | undefined => {
  switch (code) {
    case '201':
      return 'CREATED'
    case '202':
      return 'ACCEPTED'
    case '204':
      return 'NO_CONTENT'
    default:
      return undefined
  }
}

/**
 * The method name the service, the controller and the scaffold share: the
 * consumer's `serviceMethodName` rename, else `<method><Path>`. One function,
 * so the declaration and the delegation call stay in lockstep.
 */
export const toMethodName = (operation: OasOperation, enrichments: EnrichmentSchema): string => {
  return enrichments.subject?.serviceMethodName ??
    `${operation.method}${capitalize(camelCase(operation.path))}`
}

/** The KDoc line: the operation's summary, else its description. */
export const toDescription = (operation: OasOperation): string | undefined => {
  const summary = operation.summary ?? operation.description

  return summary?.replaceAll('*/', '* /')
}
