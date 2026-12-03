import type { OasOperation } from '@skmtc/core/OasOperation'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangBinary } from '@skmtc/lang-erlang/ErlangBinary'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangTuple } from '@skmtc/lang-erlang/ErlangTuple'
import {
  BODY_VARIABLE,
  OPTIONS_VARIABLE,
  REQUEST_VARIABLE,
  toPathVariable,
} from './base.ts'

/**
 * The first expression of a function: the request, as the map that the
 * hand-written client sends.
 *
 * ```erlang
 * Request = #{
 *     method => get,
 *     path => <<"/pets/{petId}">>,
 *     path_params => [{<<"petId">>, PetId}],
 *     query => [{<<"expand">>, maps:get(expand, Opts, undefined)}],
 *     headers => [],
 *     body => none
 * }
 * ```
 *
 * The path is the text of the document. The client puts each path
 * parameter in the place of its `{name}`, and leaves out a query
 * parameter and a header that is `undefined`.
 */
export class Request {
  variable: string
  method: string
  path: ErlangBinary
  pathParameters: ErlangList<PathParameter>
  query: ErlangList<OptionalParameter>
  headers: ErlangList<OptionalParameter>
  body: RequestBody | NoBody

  constructor(operation: OasOperation) {
    this.variable = REQUEST_VARIABLE
    this.method = operation.method
    this.path = new ErlangBinary(operation.path)

    this.pathParameters = ErlangList.toArguments(
      operation.toParams(['path']).map(({ name }) => new PathParameter(name)),
    )

    this.query = ErlangList.toArguments(
      operation.toParams(['query']).map(({ name }) =>
        new OptionalParameter(name)
      ),
    )

    this.headers = ErlangList.toArguments(
      operation.toParams(['header']).map(({ name }) =>
        new OptionalParameter(name)
      ),
    )

    this.body =
      operation.toRequestBody(({ contentType }) =>
        new RequestBody(contentType)
      ) ?? new NoBody()
  }

  toString(): string {
    return `${this.variable} = #{
    method => ${this.method},
    path => ${this.path},
    path_params => [${this.pathParameters}],
    query => [${this.query}],
    headers => [${this.headers}],
    body => ${this.body}
}`
  }
}

/**
 * One path parameter of a request, with its name on the wire and its
 * value, which is an argument of the function: `{<<"petId">>, PetId}`.
 */
class PathParameter {
  value: ErlangTuple

  constructor(name: string) {
    this.value = new ErlangTuple([new ErlangBinary(name), toPathVariable(name)])
  }

  toString(): string {
    return `${this.value}`
  }
}

/**
 * One query parameter or header of a request, with its name on the wire
 * and its value from the options of the function:
 * `{<<"X-Request-Id">>, maps:get('X-Request-Id', Opts, undefined)}`.
 *
 * The key of the map is the atom of the name, as gen-erlang-json writes
 * it in the type of the map. A key that the map does not have gives
 * `undefined`, and the client does not send the parameter.
 */
class OptionalParameter {
  name: ErlangBinary
  key: ErlangAtom
  options: string

  constructor(name: string) {
    this.name = new ErlangBinary(name)
    this.key = new ErlangAtom(name)
    this.options = OPTIONS_VARIABLE
  }

  toString(): string {
    return `{${this.name}, maps:get(${this.key}, ${this.options}, undefined)}`
  }
}

/**
 * The body of a request, with the media type that the document gives it:
 * `{<<"application/json">>, Body}`. The client writes the value as JSON.
 */
class RequestBody {
  value: ErlangTuple

  constructor(contentType: string) {
    this.value = new ErlangTuple([
      new ErlangBinary(contentType),
      BODY_VARIABLE,
    ])
  }

  toString(): string {
    return `${this.value}`
  }
}

/** A request with no body. */
class NoBody {
  toString(): string {
    return 'none'
  }
}
