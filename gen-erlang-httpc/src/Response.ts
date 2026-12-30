import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangJsonDecodeValue, ErlangJsonReader } from '@skmtc/gen-erlang-json'
import { ErlangRemoteCall } from '@skmtc/lang-erlang/ErlangCall'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangTuple } from '@skmtc/lang-erlang/ErlangTuple'
import {
  CLIENT_MODULE,
  CLIENT_VARIABLE,
  type OperationNames,
  REQUEST_VARIABLE,
} from './base.ts'
import { ErrorResponse, SuccessResponse } from './OperationResponses.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResponseArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The names of the types of the function, for a schema with no name. */
  names: OperationNames
}

/**
 * The last expression of a function: the request is sent, and the answer
 * is read.
 *
 * ```erlang
 * api_client:request(Client, Request, fun pet_model:from_json/1, fun error_model:from_json/1)
 * ```
 *
 * The third argument reads the body of a success, and the fourth reads
 * the body of an error. Each is a function, or `none` when the document
 * gives the body no schema. `result` is the type that the function then
 * gives: `{ok, pet_model:t()} | ok | {error, api_client:error(error_model:t())}`.
 */
export class Response {
  value: ValueDecode | ValueJson | ValueNone
  error: ErrorDecode | ErrorJson
  result: ResultType
  call: ErlangRemoteCall

  constructor({ context, destinationPath, operation, names }: ResponseArgs) {
    const success = new SuccessResponse(operation)
    const error = new ErrorResponse(operation)

    this.value = success.schema
      .map((schema) =>
        new ValueDecode({ context, destinationPath, schema, fallbackName: names.response })
      )
      .valueOrElse(() => success.isJson ? new ValueJson() : new ValueNone())

    this.error = error.schema
      .map((schema) =>
        new ErrorDecode({ context, destinationPath, schema, fallbackName: names.error })
      )
      .valueOrElse(() => new ErrorJson())

    this.result = new ResultType({
      value: this.value.result,
      error: this.error.result,
    })

    this.call = new ErlangRemoteCall({
      module: CLIENT_MODULE,
      function: 'request',
      arguments: [
        CLIENT_VARIABLE,
        REQUEST_VARIABLE,
        this.value.reader,
        this.error.reader,
      ],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

type ResultTypeArgs = {
  /** What a success gives: `{ok, pet_model:t()} | ok`, or `ok`. */
  value: Stringable
  /** What an error gives: `{error, api_client:error()}`. */
  error: Stringable
}

/** The type that a function gives: `{ok, pet_model:t()} | ok | {error, api_client:error()}`. */
class ResultType {
  value: Stringable
  error: Stringable

  constructor({ value, error }: ResultTypeArgs) {
    this.value = value
    this.error = error
  }

  toString(): string {
    return `${this.value} | ${this.error}`
  }
}

/**
 * What a success with a body gives: `{ok, pet_model:t()} | ok`.
 *
 * `api_client:request/4` gives `ok` for each `2xx` answer with an empty
 * body, also for a status that the document does not have. Thus the type
 * has `ok` for each function that reads a body.
 */
class OkValue {
  value: ErlangTuple

  constructor(type: Stringable) {
    this.value = new ErlangTuple(['ok', type])
  }

  toString(): string {
    return `${this.value} | ok`
  }
}

type ReadArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type of the value when the document gives it none. */
  fallbackName: string
}

/**
 * A success whose body has a schema. gen-erlang-json gives the type of
 * the value and the function that reads it, for a `$ref`
 * (`fun pet_model:from_json/1`) and for a schema with no name.
 */
class ValueDecode {
  reader: Stringable
  result: OkValue

  constructor(args: ReadArgs) {
    const value = new ErlangJsonReader(args)

    this.reader = value.decoder
    this.result = new OkValue(value.type)
  }
}

/**
 * A success whose body is JSON with no schema: the document says nothing
 * about the value, so the function gives it as `json:decode/1` did.
 */
class ValueJson {
  reader: JsonReader
  result: OkValue

  constructor() {
    this.reader = new JsonReader()
    this.result = new OkValue(new ErlangJsonDecodeValue())
  }
}

/** A function that gives a JSON value back as it is: `fun(Json) -> Json end`. */
class JsonReader {
  toString(): string {
    return 'fun(Json) -> Json end'
  }
}

/** A success with no body: nothing is read, and the function gives `ok`. */
class ValueNone {
  reader = 'none' as const
  result = 'ok' as const
}

/**
 * An error whose body has a schema. gen-erlang-json gives the type of the
 * body and the function that reads it. The function of the operation
 * gives `{error, api_client:error(error_model:t())}`.
 */
class ErrorDecode {
  reader: Stringable
  result: ErlangTuple

  constructor(args: ReadArgs) {
    const body = new ErlangJsonReader(args)

    this.reader = body.decoder

    this.result = new ErlangTuple([
      'error',
      new ErlangRemoteType({
        module: CLIENT_MODULE,
        name: 'error',
        parameters: [body.type],
      }),
    ])
  }
}

/**
 * An error whose body has no schema: the client gives the body as
 * `json:decode/1` did. The function gives `{error, api_client:error()}`.
 */
class ErrorJson {
  reader = 'none' as const
  result: ErlangTuple

  constructor() {
    this.result = new ErlangTuple([
      'error',
      new ErlangRemoteType({ module: CLIENT_MODULE, name: 'error' }),
    ])
  }
}
