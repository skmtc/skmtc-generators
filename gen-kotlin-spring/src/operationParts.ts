import { capitalize, camelCase } from '@skmtc/core'
import type { GenerateContextType, OasOperation, Stringable } from '@skmtc/core'
import { KtAnnotation, register } from '@skmtc/lang-kotlin'
import { toKotlinValue } from '@skmtc/gen-kotlin-jackson'
import { type SpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import type { EnrichmentSchema } from './enrichments.ts'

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
