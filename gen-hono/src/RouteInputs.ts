import type { GenerateContextType, OasOperation, OasParameterLocation } from '@skmtc/core'
import { ZodProjection } from '@skmtc/gen-zod'
import { toInputSchemaName } from './base.ts'

type RouteInputsArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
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

const parameterParts: { location: OasParameterLocation; target: ValidationTarget; key: string }[] =
  [
    { location: 'path', target: 'param', key: 'params' },
    { location: 'query', target: 'query', key: 'query' },
    { location: 'header', target: 'header', key: 'headers' },
    { location: 'cookie', target: 'cookie', key: 'cookies' },
  ]

// In order of preference: a body that offers JSON is read as JSON.
// `undefined` reads the JSON media type of the body. `multipart/form-data`
// is not here: its parts can be files, which a schema of gen-zod refuses.
const bodyParts: { target: ValidationTarget; mediaType: string | undefined }[] = [
  { target: 'json', mediaType: undefined },
  { target: 'form', mediaType: 'application/x-www-form-urlencoded' },
]

/**
 * What the document says a route reads from the request: the parameters of
 * each location that has any, and the body.
 *
 * A JSON or URL-encoded form body is validated. A body under any other media type has no
 * parser, so it is `streamed`: the handler gets its stream, unread.
 *
 * Each part is in three places of the output: the route's validators, the
 * handler's input type and the call of the handler. This class reads the
 * operation once for the three. It renders nothing.
 */
export class RouteInputs {
  validated: ValidatedPart[]
  streamed: boolean

  constructor({ context, operation, destinationPath }: RouteInputsArgs) {
    const parameters = parameterParts
      .filter(({ location }) => operation.toParams([location]).length > 0)
      .map(({ location, target, key }) => ({
        target,
        key,
        schema: operation.toParametersObject([location]),
      }))

    const bodies = bodyParts.flatMap(({ target, mediaType }) => {
      const schema = operation.toRequestBody(({ schema }) => schema, mediaType)

      return schema === undefined ? [] : [{ target, key: 'body', schema }]
    })

    this.validated = [...parameters, ...bodies.slice(0, 1)].map(({ target, key, schema }) => ({
      target,
      key,
      schemaName: context.insertNormalizedModel(ZodProjection, {
        schema,
        fallbackName: toInputSchemaName(operation, key),
        destinationPath,
      }).identifier.name,
    }))

    this.streamed = bodies.length === 0 && operation.requestBody !== undefined
  }
}
