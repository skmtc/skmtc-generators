import type { OasOperation } from '@skmtc/core/oas'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { toBinaryLiteral } from '@skmtc/lang-erlang/toBinaryLiteral'

/**
 * The first expression of a function: the request, as the map that the
 * hand-written client sends.
 *
 * ```erlang
 * Request = #{
 *     method => get,
 *     path => <<"/pets/{petId}">>,
 *     path_params => [{<<"petId">>, maps:get(petId, Params, undefined)}],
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
  path: string
  pathParameters: ErlangList<ParameterEntry>
  query: ErlangList<ParameterEntry>
  headers: ErlangList<ParameterEntry>
  body: RequestBody | NoBody

  constructor(operation: OasOperation) {
    this.method = operation.method
    this.path = operation.path

    this.pathParameters = ErlangList.toArguments(
      operation.toParams(['path']).map(({ name }) => new ParameterEntry(name)),
    )

    this.query = ErlangList.toArguments(
      operation.toParams(['query']).map(({ name }) => new ParameterEntry(name)),
    )

    this.headers = ErlangList.toArguments(
      operation.toParams(['header']).map(({ name }) =>
        new ParameterEntry(name)
      ),
    )

    this.body = operation.toRequestBody(({ contentType }) =>
      new RequestBody(contentType)
    ) ?? new NoBody()
  }

  toString(): string {
    return `Request = #{
    method => ${this.method},
    path => ${toBinaryLiteral(this.path)},
    path_params => [${this.pathParameters}],
    query => [${this.query}],
    headers => [${this.headers}],
    body => ${this.body}
}`
  }
}

/**
 * One parameter of a request, with its name on the wire and its value
 * from the map of the function:
 * `{<<"X-Request-Id">>, maps:get('X-Request-Id', Params, undefined)}`.
 *
 * The key of the map is the atom of the name, as gen-erlang-json writes
 * it in the type of the map.
 */
class ParameterEntry {
  name: string
  key: ErlangAtom

  constructor(name: string) {
    this.name = name
    this.key = new ErlangAtom(name)
  }

  toString(): string {
    return `{${toBinaryLiteral(this.name)}, maps:get(${this.key}, Params, undefined)}`
  }
}

/**
 * The body of a request, with the media type that the document gives it:
 * `{<<"application/json">>, Body}`. The client writes the value as JSON.
 */
class RequestBody {
  contentType: string

  constructor(contentType: string) {
    this.contentType = contentType
  }

  toString(): string {
    return `{${toBinaryLiteral(this.contentType)}, Body}`
  }
}

/** A request with no body. */
class NoBody {
  toString(): string {
    return 'none'
  }
}
