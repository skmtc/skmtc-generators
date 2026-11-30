import {
  PyCall,
  PyDict,
  PyDictEntry,
  PyKeywordArgument,
  PySnippet,
  toStringLiteral,
} from '@skmtc/lang-python'
import type {
  GenerateContextType,
  OasOperation,
  OasParameterLocation,
  Stringable,
} from '@skmtc/core'
import { toParameterName } from './base.ts'

/** Each location of a parameter, and the argument of `request` that takes it. */
const parameterGroups: { location: OasParameterLocation; keyword: string }[] = [
  { location: 'path', keyword: 'path_params' },
  { location: 'query', keyword: 'query' },
  { location: 'header', keyword: 'headers' },
]

type RequestCallArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** `return`, or `return await` in an `async def`. */
  returns: string
  hasBody: boolean
  /** The type that the response is parsed into. */
  responseType: Stringable
}

/**
 * The statement of a method: the request, through the client's one
 * `request` method.
 *
 * ```python
 * return self._client.request("get", "/pets/{petId}", path_params={"petId": pet_id}, cast_to=Pet)
 * ```
 *
 * The path stays a template, and the client puts each path parameter in
 * with its escapes.
 */
export class RequestCall extends PySnippet {
  returns: string
  call: PyCall

  constructor(
    { context, operation, returns, hasBody, responseType }: RequestCallArgs,
  ) {
    super({ context })

    this.returns = returns

    this.call = new PyCall({
      callee: 'self._client.request',
      args: [
        toStringLiteral(operation.method),
        toStringLiteral(operation.path),
        ...parameterGroups.map(({ location, keyword }) =>
          new ParameterGroup({
            keyword,
            names: operation.toParams([location]).map(({ name }) => name),
          })
        ).filter((group) => group.names.length > 0),
        hasBody
          ? new PyKeywordArgument({ name: 'body', value: 'body' })
          : undefined,
        new PyKeywordArgument({ name: 'cast_to', value: responseType }),
      ],
    })
  }

  override toString(): string {
    return `${this.returns} ${this.call}`
  }
}

type ParameterGroupArgs = {
  keyword: string
  /** The names of the parameters, as they are on the wire. */
  names: string[]
}

/** The parameters of one location: `query={"limit": limit, "petId": pet_id}`. */
class ParameterGroup {
  names: string[]
  argument: PyKeywordArgument

  constructor({ keyword, names }: ParameterGroupArgs) {
    this.names = names

    this.argument = new PyKeywordArgument({
      name: keyword,
      value: new PyDict(
        names.map((name) =>
          new PyDictEntry({ key: name, value: toParameterName(name) })
        ),
      ),
    })
  }

  toString(): string {
    return `${this.argument}`
  }
}
