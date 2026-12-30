import { type Maybe, nothing } from '@skmtc/core/Nothing'
import {
  PyCall,
  PyDict,
  PyDictEntry,
  PyKeywordArgument,
  PySnippet,
  toStringLiteral,
} from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameterLocation } from '@skmtc/core/OasParameterTypes'
import type { Stringable } from '@skmtc/core/Stringable'
import type { MethodParameter } from './MethodParameter.ts'
import type { NamedParameter, OperationParameters } from './OperationParameters.ts'
import type { SuccessResponses } from './SuccessResponses.ts'

/** Each location of a parameter, and the argument of `request` that takes it. */
const parameterGroups: { location: OasParameterLocation; keyword: string }[] = [
  { location: 'path', keyword: 'path_params' },
  { location: 'query', keyword: 'query' },
  { location: 'header', keyword: 'headers' },
]

type RequestCallArgs = {
  context: GenerateContextType
  operation: OasOperation
  parameters: OperationParameters
  /** `return`, or `return await` in an `async def`. */
  returns: string
  body: Maybe<MethodParameter>
  /** The type that the response is parsed into. */
  responseType: Stringable
  responses: SuccessResponses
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
 *
 * A method that returns `None` for one success status and a value for
 * another one also says which statuses have a body:
 *
 * ```python
 * return self._client.request("get", "/pets/{petId}", cast_to=Pet, has_body={"200": True, "204": False})
 * ```
 */
export class RequestCall extends PySnippet {
  returns: string
  call: PyCall

  constructor(
    {
      context,
      operation,
      parameters,
      returns,
      body,
      responseType,
      responses,
    }: RequestCallArgs,
  ) {
    super({ context })

    this.returns = returns

    this.call = new PyCall({
      callee: 'self._client.request',
      args: [
        toStringLiteral(operation.method),
        toStringLiteral(operation.path),
        ...parameterGroups.map(({ location, keyword }) =>
          new ParameterGroup({ keyword, parameters: parameters.in(location) })
        ).filter((group) => group.parameters.length > 0),
        body.map(() => new PyKeywordArgument({ name: 'body', value: 'body' })),
        new PyKeywordArgument({ name: 'cast_to', value: responseType }),
        responses.canBeEmpty ? new ResponseBodies(responses) : nothing,
      ],
    })
  }

  override toString(): string {
    return `${this.returns} ${this.call}`
  }
}

type ParameterGroupArgs = {
  keyword: string
  parameters: NamedParameter[]
}

/** The parameters of one location: `query={"limit": limit, "petId": pet_id}`. */
class ParameterGroup {
  parameters: NamedParameter[]
  argument: PyKeywordArgument

  constructor({ keyword, parameters }: ParameterGroupArgs) {
    this.parameters = parameters

    // The key is the name on the wire, and the value is the Python name.
    this.argument = new PyKeywordArgument({
      name: keyword,
      value: new PyDict(
        parameters.map(({ parameter, name }) =>
          new PyDictEntry({ key: parameter.name, value: name })
        ),
      ),
    })
  }

  toString(): string {
    return `${this.argument}`
  }
}

/**
 * Whether each success status of the document has a body:
 * `has_body={"200": True, "204": False}`. The base client returns `None`
 * only for a status that has none.
 */
class ResponseBodies {
  argument: PyKeywordArgument

  constructor({ all }: SuccessResponses) {
    this.argument = new PyKeywordArgument({
      name: 'has_body',
      value: new PyDict(
        all.map(({ status, hasBody }) =>
          new PyDictEntry({ key: status, value: hasBody ? 'True' : 'False' })
        ),
      ),
    })
  }

  toString(): string {
    return `${this.argument}`
  }
}
