import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { ErlangJsonReader } from '@skmtc/gen-erlang-json'
import { ErlangRemoteCall } from '@skmtc/lang-erlang/ErlangCall'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangTuple } from '@skmtc/lang-erlang/ErlangTuple'
import { CLIENT_MODULE } from './base.ts'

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
 * api_client:request(Client, Request, fun pet_model:from_json/1)
 * ```
 *
 * gen-erlang-json gives the type of the value and the function that
 * reads it, for a `$ref` and for a schema with no name. The function
 * gives `{ok, pet_model:t()} | {error, api_client:error()}`.
 */
export class ResponseDecode {
  result: ErlangList
  call: ErlangRemoteCall

  constructor(args: ResponseDecodeArgs) {
    const value = new ErlangJsonReader(args)

    this.result = ErlangList.toUnion([
      new ErlangTuple(['ok', value.type]),
      new ClientError(),
    ])

    this.call = new ErlangRemoteCall({
      module: CLIENT_MODULE,
      function: 'request',
      arguments: ['Client', 'Request', value.decoder],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

/**
 * The last expression of a function whose response has no body: the
 * request is sent, and nothing is read.
 *
 * ```erlang
 * api_client:request(Client, Request)
 * ```
 *
 * The function gives `ok | {error, api_client:error()}`.
 */
export class ResponseDiscard {
  result: ErlangList
  call: ErlangRemoteCall

  constructor() {
    this.result = ErlangList.toUnion(['ok', new ClientError()])

    this.call = new ErlangRemoteCall({
      module: CLIENT_MODULE,
      function: 'request',
      arguments: ['Client', 'Request'],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

/** What a function gives when it has no value to give: `{error, api_client:error()}`. */
class ClientError {
  value: ErlangTuple

  constructor() {
    this.value = new ErlangTuple([
      'error',
      new ErlangRemoteType({ module: CLIENT_MODULE, name: 'error' }),
    ])
  }

  toString(): string {
    return `${this.value}`
  }
}
