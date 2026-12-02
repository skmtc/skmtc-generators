import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameterLocation } from '@skmtc/core/OasParameterTypes'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toZodValue, ZodProjection } from '@skmtc/gen-zod'
import { createVariable, defineAndRegister } from '@skmtc/lang-typescript'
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
 *   schema is gen-zod's with `coerce`, which reads a number and a boolean
 *   from text. It is defined in the route's file.
 * - A JSON body is a model of gen-zod. A body that offers JSON is read as
 *   JSON.
 * - A body under any other media type has no parser, so it is `streamed`:
 *   the handler gets its stream, unread. `multipart/form-data` is one of
 *   them: its parts can be files, which a schema of gen-zod refuses.
 *
 * Each part is in three places of the output: the route's validators, the
 * handler's input type and the call of the handler. This class reads the
 * operation once for the three. It renders nothing.
 */
export class RouteInputs {
  validated: ValidatedPart[]
  streamed: boolean

  constructor({ context, operation, destinationPath }: RouteInputsArgs) {
    const json = operation.toRequestBody(({ schema }) => schema)

    const form = operation.toRequestBody(
      ({ schema }) => schema,
      'application/x-www-form-urlencoded',
    )

    const parameters: TextPart[] = parameterParts
      .filter(({ location }) => operation.toParams([location]).length > 0)
      .map(({ location, target, key }) => ({
        target,
        key,
        schema: operation.toParametersObject([location]),
      }))

    const forms: TextPart[] = json === undefined && form !== undefined
      ? [{ target: 'form', key: 'body', schema: form }]
      : []

    const text: ValidatedPart[] = [...parameters, ...forms].map(({ target, key, schema }) => ({
      target,
      key,
      schemaName: defineAndRegister(context, {
        identifier: createVariable(toInputSchemaName(operation, key)),
        // A form body is often a `$ref`, and a reference to a model does not
        // coerce. So the schema is resolved and defined here.
        value: toZodValue({
          schema: schema.resolve(),
          required: true,
          destinationPath,
          context,
          coerce: true,
        }),
        destinationPath,
      }).identifier.name,
    }))

    const body: ValidatedPart[] = json === undefined ? [] : [{
      target: 'json',
      key: 'body',
      schemaName: context.insertNormalizedModel(ZodProjection, {
        schema: json,
        fallbackName: toInputSchemaName(operation, 'body'),
        destinationPath,
      }).identifier.name,
    }]

    this.validated = [...text, ...body]

    this.streamed = json === undefined && form === undefined &&
      operation.requestBody !== undefined
  }
}
