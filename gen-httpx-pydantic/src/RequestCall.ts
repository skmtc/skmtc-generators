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
  hasBody: boolean
  /** The type that the response is parsed into. */
  responseType: Stringable
  successes: SuccessResponses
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
    {
      context,
      operation,
      parameters,
      returns,
      hasBody,
      responseType,
      successes,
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
        hasBody
          ? new PyKeywordArgument({ name: 'body', value: 'body' })
          : undefined,
        new PyKeywordArgument({ name: 'cast_to', value: responseType }),
        successes.isMixed ? new BodyStatuses(successes) : undefined,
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
 * Which success statuses have a body: `has_body={"200": True, "204": False}`.
 *
 * A call has it only when they differ. It then names each success of the
 * document, because an exact status wins over `2XX`.
 */
class BodyStatuses {
  argument: PyKeywordArgument

  constructor(successes: SuccessResponses) {
    this.argument = new PyKeywordArgument({
      name: 'has_body',
      value: new PyDict(
        successes.all.map(({ status, hasBody }) =>
          new PyDictEntry({ key: status, value: hasBody ? 'True' : 'False' })
        ),
      ),
    })
  }

  toString(): string {
    return `${this.argument}`
  }
}
