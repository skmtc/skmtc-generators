import type { OasOperation } from '@skmtc/core/OasOperation'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangBinary } from '@skmtc/lang-erlang/ErlangBinary'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangTuple } from '@skmtc/lang-erlang/ErlangTuple'

/**
 * The first expression of a function: the request, as the map that the
 * hand-written client sends.
 *
 * ```erlang
 * Request = #{
 *     method => get,
 *     path => <<"/pets/{petId}">>,
 *     path_params => [{<<"petId">>, maps:get(petId, Params)}],
 *     query => [{<<"expand">>, maps:get(expand, Params, undefined)}],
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
  method: string
  path: ErlangBinary
  pathParameters: ErlangList<PathParameter>
  query: ErlangList<OptionalParameter>
  headers: ErlangList<OptionalParameter>
  body: RequestBody | NoBody

  constructor(operation: OasOperation) {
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
    return `Request = #{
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
 * value from the map of the function:
 * `{<<"petId">>, maps:get(petId, Params)}`.
 *
 * A path has a place for each of its parameters, so the map must have
 * the key: its type says so (`petId := integer()`).
 */
class PathParameter {
  name: ErlangBinary
  key: ErlangAtom

  constructor(name: string) {
    this.name = new ErlangBinary(name)
    this.key = new ErlangAtom(name)
  }

  toString(): string {
    return `{${this.name}, maps:get(${this.key}, Params)}`
  }
}

/**
 * One query parameter or header of a request, with its name on the wire
 * and its value from the map of the function:
 * `{<<"X-Request-Id">>, maps:get('X-Request-Id', Params, undefined)}`.
 *
 * The key of the map is the atom of the name, as gen-erlang-json writes
 * it in the type of the map. A key that the map does not have gives
 * `undefined`, and the client does not send the parameter.
 */
class OptionalParameter {
  name: ErlangBinary
  key: ErlangAtom

  constructor(name: string) {
    this.name = new ErlangBinary(name)
    this.key = new ErlangAtom(name)
  }

  toString(): string {
    return `{${this.name}, maps:get(${this.key}, Params, undefined)}`
  }
}

/**
 * The body of a request, with the media type that the document gives it:
 * `{<<"application/json">>, Body}`. The client writes the value as JSON.
 */
class RequestBody {
  value: ErlangTuple

  constructor(contentType: string) {
    this.value = new ErlangTuple([new ErlangBinary(contentType), 'Body'])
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
