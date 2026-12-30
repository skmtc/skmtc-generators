import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameterLocation } from '@skmtc/core/OasParameterTypes'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { ZodProjection } from '@skmtc/gen-zod'
import { InputSchema } from './InputSchema.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RouteInputsArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** The handler of the operation in the run. The names of the schemas start with it. */
  handlerName: string
  destinationPath: WorkspacePath
}

/** The parts of a request `@hono/zod-validator` can check. */
export type ValidationTarget = 'param' | 'query' | 'header' | 'cookie' | 'json' | 'form'

/** One part of the request that a route checks against a schema of gen-zod. */
export type ValidatedPart = {
  target: ValidationTarget
  /** The key of the handler's input that holds the checked value. */
  key: string
  schemaName: string
}

/** A part of the request that arrives as text, before its schema is defined. */
type TextPart = {
  target: ValidationTarget
  key: string
  schema: OasSchema | OasRef<'schema'>
}

const parameterParts: { location: OasParameterLocation; target: ValidationTarget; key: string }[] =
  [
    { location: 'path', target: 'param', key: 'params' },
    { location: 'query', target: 'query', key: 'query' },
    { location: 'header', target: 'header', key: 'headers' },
    { location: 'cookie', target: 'cookie', key: 'cookies' },
  ]

/**
 * What the document says a route reads from the request: the parameters of
 * each location that has any, and the body.
 *
 * - Parameters and the fields of a URL-encoded form arrive as text. Their
 *   schema is an `InputSchema`, defined in the route's file.
 * - A JSON body is a model of gen-zod. A body that offers JSON is read as
 *   JSON.
 * - A body under any other media type has no parser, so it is `streamed`:
 *   the handler gets its stream, unread. `multipart/form-data` is one of
 *   them: its parts can be files, which a schema of gen-zod refuses.
 *
 * Each part is in three places of the output: the route's validators, the
 * handler's input type and the call of the handler. This class is how each
 * of them reads the operation. An insert is made once, so a second read
 * defines nothing. It renders nothing.
 */
export class RouteInputs {
  validated: ValidatedPart[]
  streamed: boolean

  constructor({ context, operation, handlerName, destinationPath }: RouteInputsArgs) {
    const json = operation.toRequestBodySchema()
    const form = operation.toRequestBodySchema('application/x-www-form-urlencoded')

    const parameters: TextPart[] = parameterParts
      .filter(({ location }) => operation.toParams([location]).length > 0)
      .map(({ location, target, key }) => ({
        target,
        key,
        schema: operation.toParametersObject([location]),
      }))

    const forms = json.isNothing()
      ? form.map((schema): TextPart[] => [{ target: 'form', key: 'body', schema }]).valueOr([])
      : []

    const text: ValidatedPart[] = [...parameters, ...forms].map(({ target, key, schema }) => ({
      target,
      key,
      schemaName: context.insert({
        projection: InputSchema,
        params: { handlerName, key, schema, exportPath: destinationPath },
      }).toName(),
    }))

    const body = json
      .map((ref): ValidatedPart[] => [{
        target: 'json',
        key: 'body',
        schemaName: context.insert({ projection: ZodProjection, ref, destinationPath }).toName(),
      }])
      .valueOr([])

    this.validated = [...text, ...body]

    this.streamed = json.isNothing() && form.isNothing() && !operation.requestBody.isNothing()
  }
}
