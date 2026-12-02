import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import { toErlangJsonDecodeValue } from '@skmtc/gen-erlang-json'
import { ErlangIndented } from '@skmtc/lang-erlang/ErlangIndented'
import { CLIENT_MODULE } from './base.ts'
import { SchemaType } from './SchemaType.ts'

type ResponseDecodeArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type of the value when the document gives it none. */
  fallbackName: string
}

/**
 * The last expression of a function whose response has a body: the
 * request is sent, and the JSON of the response is read into the value.
 *
 * ```erlang
 * api_client:request(Client, Request, fun(Json) ->
 *     pet_model:from_json(Json)
 * end)
 * ```
 *
 * gen-erlang-json writes the code that reads the JSON, for a `$ref` and
 * for a schema with no name.
 */
export class ResponseDecode {
  result: DecodedResult
  decoder: ErlangIndented

  constructor(
    { context, destinationPath, schema, fallbackName }: ResponseDecodeArgs,
  ) {
    this.result = new DecodedResult(
      new SchemaType({ context, destinationPath, schema, fallbackName }),
    )

    this.decoder = new ErlangIndented(
      toErlangJsonDecodeValue({
        context,
        destinationPath,
        schema,
        subject: 'Json',
        depth: 0,
      }),
    )
  }

  toString(): string {
    return `${CLIENT_MODULE}:request(Client, Request, fun(Json) ->
${this.decoder}
end)`
  }
}

/** What a function with a value gives: `{ok, pet_model:t()} | {error, api_client:error()}`. */
class DecodedResult {
  type: SchemaType

  constructor(type: SchemaType) {
    this.type = type
  }

  toString(): string {
    return `{ok, ${this.type}} | {error, ${CLIENT_MODULE}:error()}`
  }
}

/**
 * The last expression of a function whose response has no body: the
 * request is sent, and nothing is read.
 *
 * ```erlang
 * api_client:request(Client, Request)
 * ```
 */
export class ResponseDiscard {
  result: DiscardedResult = new DiscardedResult()

  toString(): string {
    return `${CLIENT_MODULE}:request(Client, Request)`
  }
}

/** What a function with no value gives: `ok | {error, api_client:error()}`. */
class DiscardedResult {
  toString(): string {
    return `ok | {error, ${CLIENT_MODULE}:error()}`
  }
}
