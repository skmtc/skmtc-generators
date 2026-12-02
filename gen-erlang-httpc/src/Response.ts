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

type ResponseArgs = {
  context: GenerateContextType
  destinationPath: string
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
 * gives: `{ok, pet_model:t()} | {error, api_client:error(error_model:t())}`.
 */
export class Response {
  value: ValueDecode | ValueJson | ValueNone
  error: ErrorDecode | ErrorJson
  result: ResultType
  call: ErlangRemoteCall

  constructor({ context, destinationPath, operation, names }: ResponseArgs) {
    const success = new SuccessResponse(operation)
    const error = new ErrorResponse(operation)
    const empty = new EmptySuccess(success.canBeEmpty)

    this.value = success.schema !== undefined
      ? new ValueDecode({
        context,
        destinationPath,
        schema: success.schema,
        fallbackName: names.response,
        empty,
      })
      : success.isJson
      ? new ValueJson(empty)
      : new ValueNone()

    this.error = error.schema === undefined
      ? new ErrorJson()
      : new ErrorDecode({
        context,
        destinationPath,
        schema: error.schema,
        fallbackName: names.error,
      })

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
  /** What a success gives: `{ok, pet_model:t()}`, or `ok`. */
  value: Stringable
  /** What an error gives: `{error, api_client:error()}`. */
  error: Stringable
}

/** The type that a function gives: `{ok, pet_model:t()} | {error, api_client:error()}`. */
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
 * The `ok` of a function that gives a value for one success status, and
 * has another success status with no body (`200` and `204`): ` | ok`
 * after the type of the value, and nothing after any other.
 */
class EmptySuccess {
  canBeEmpty: boolean

  constructor(canBeEmpty: boolean) {
    this.canBeEmpty = canBeEmpty
  }

  toString(): string {
    return this.canBeEmpty ? ' | ok' : ''
  }
}

type OkValueArgs = {
  /** The type of the value. */
  type: Stringable
  empty: EmptySuccess
}

/** What a success with a body gives: `{ok, pet_model:t()}`. */
class OkValue {
  value: ErlangTuple
  empty: EmptySuccess

  constructor({ type, empty }: OkValueArgs) {
    this.value = new ErlangTuple(['ok', type])
    this.empty = empty
  }

  toString(): string {
    return `${this.value}${this.empty}`
  }
}

type ReadArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type of the value when the document gives it none. */
  fallbackName: string
}

type ValueDecodeArgs = ReadArgs & {
  empty: EmptySuccess
}

/**
 * A success whose body has a schema. gen-erlang-json gives the type of
 * the value and the function that reads it, for a `$ref`
 * (`fun pet_model:from_json/1`) and for a schema with no name.
 */
class ValueDecode {
  reader: Stringable
  result: OkValue

  constructor({ empty, ...args }: ValueDecodeArgs) {
    const value = new ErlangJsonReader(args)

    this.reader = value.decoder
    this.result = new OkValue({ type: value.type, empty })
  }
}

/**
 * A success whose body is JSON with no schema: the document says nothing
 * about the value, so the function gives it as `json:decode/1` did.
 */
class ValueJson {
  reader: JsonReader
  result: OkValue

  constructor(empty: EmptySuccess) {
    this.reader = new JsonReader()
    this.result = new OkValue({ type: new ErlangJsonDecodeValue(), empty })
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
