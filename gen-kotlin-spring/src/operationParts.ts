import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Stringable } from '@skmtc/core/Stringable'
import { KtAnnotation, register } from '@skmtc/lang-kotlin'
import { toKotlinValue } from '@skmtc/gen-kotlin-jackson'
import { HTTP_PACKAGE, type SpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ToReturnTypeArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
}

/** The lowest-2xx JSON body, or nothing (Kotlin's implicit `Unit`). */
export const toReturnType = (
  { context, operation, destinationPath }: ToReturnTypeArgs
): Maybe<Stringable> => {
  return operation
    .toSuccessSchema()
    .map(ref => toKotlinValue({ schema: ref.origin === 'root' ? ref.resolve() : ref, destinationPath, required: true, context }))
}

type ToMappingAnnotationArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
      target: nothing,
      packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE),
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

/** The constant of Spring's `HttpStatus` for each status that a controller declares. */
const STATUS_NAMES: ReadonlyMap<string, string> = new Map([
  ['201', 'CREATED'],
  ['202', 'ACCEPTED'],
  ['204', 'NO_CONTENT']
])

type ToResponseStatusArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
}

/**
 * The `@ResponseStatus` of a controller method, for a success status that
 * is not the default (decision 6): 200 is Spring's default and has none,
 * and neither has a status that {@link STATUS_NAMES} does not name.
 */
export const toResponseStatus = (
  { context, destinationPath, operation }: ToResponseStatusArgs
): Maybe<ResponseStatus> => {
  return operation
    .toSuccessResponseCode()
    .map(code => STATUS_NAMES.get(code) ?? nothing)
    .map(statusName => new ResponseStatus({ context, destinationPath, statusName }))
}

type ResponseStatusArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The constant of `HttpStatus`: `CREATED`. */
  statusName: string
}

/** The annotation `@ResponseStatus(HttpStatus.CREATED)`, with its imports. */
class ResponseStatus extends KtAnnotation {
  constructor({ context, destinationPath, statusName }: ResponseStatusArgs) {
    super({
      context,
      destinationPath,
      name: 'ResponseStatus',
      target: nothing,
      packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE),
      args: [`HttpStatus.${statusName}`]
    })

    register(context, { imports: { [HTTP_PACKAGE]: ['HttpStatus'] }, destinationPath })
  }
}

/** The KDoc line: the operation's summary, else its description. */
export const toDescription = (operation: OasOperation): Maybe<string> => {
  return operation.summary
    .or(operation.description)
    .map(summary => summary.replaceAll('*/', '* /'))
}
