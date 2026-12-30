import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toParameterName } from './base.ts'

/** The Spring annotation that binds an input to a controller parameter. */
export type BindingName = 'PathVariable' | 'RequestParam' | 'RequestHeader' | 'RequestBody'

/**
 * Header parameters the OpenAPI Parameter Object says SHALL be ignored:
 * `Accept` and `Content-Type` are governed by the operation's content, and
 * `Authorization` by `securitySchemes`. Documents declare them anyway — a
 * header named there is still not bound.
 *
 * Compared case-insensitively, since HTTP header names are.
 */
const IGNORED_HEADERS = new Set(['accept', 'content-type', 'authorization'])

type ParameterInputArgs = {
  parameter: OasParameter
  binding: BindingName
}

/** What the document says about one parameter of an operation. */
export class ParameterInput {
  name: string
  wireName: Maybe<string>
  binding: BindingName
  schema: OasSchema | OasRef<'schema'>
  required: boolean

  constructor({ parameter, binding }: ParameterInputArgs) {
    this.name = toParameterName(parameter.name)
    this.wireName = new Present(parameter.name)
    this.binding = binding
    this.schema = parameter.toSchema()
    this.required = parameter.required
  }
}

type BodyInputArgs = {
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/** What the document says about the request body of an operation. */
export class BodyInput {
  name = 'body'
  /** A body has no name in the request. */
  wireName: Maybe<string> = nothing
  binding: BindingName = 'RequestBody'
  schema: OasSchema | OasRef<'schema'>
  required: boolean

  constructor({ schema, required }: BodyInputArgs) {
    this.schema = schema
    this.required = required
  }
}

/** One input of an operation: a parameter, or the request body. */
export type OperationInput = ParameterInput | BodyInput

/**
 * The inputs of an operation, in the order the generated signatures carry:
 * path parameters, then query parameters, then header parameters, then the
 * request body.
 *
 * It renders nothing. The service method, the controller method and the
 * scaffold's method each read it and make their own parameters from it.
 */
export class OperationInputs {
  items: OperationInput[]

  constructor(operation: OasOperation) {
    const path = operation
      .toParams(['path'])
      .map(parameter => new ParameterInput({ parameter, binding: 'PathVariable' }))

    const query = operation
      .toParams(['query'])
      .map(parameter => new ParameterInput({ parameter, binding: 'RequestParam' }))

    const header = operation
      .toParams(['header'])
      .filter(parameter => !IGNORED_HEADERS.has(parameter.name.toLowerCase()))
      .map(parameter => new ParameterInput({ parameter, binding: 'RequestHeader' }))

    const body = operation.toRequestBody(({ schema, requestBody }) => {
      return new BodyInput({ schema: schema.origin === 'root' ? schema.resolve() : schema, required: requestBody.required })
    })

    this.items = [...path, ...query, ...header, ...body.map(input => [input]).valueOr([])]
  }
}
