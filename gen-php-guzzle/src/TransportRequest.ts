import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { PhpArray, PhpArrayEntry } from '@skmtc/lang-php/PhpArray'
import { PhpCall, PhpNamedArgument } from '@skmtc/lang-php/PhpCall'
import { PhpList } from '@skmtc/lang-php/PhpList'
import { PhpPathFormat } from '@skmtc/lang-php/PhpPathFormat'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { toStringLiteral } from '@skmtc/lang-php/toStringLiteral'
import { BODY_NAME, TRANSPORT_NAME, TRANSPORT_PATH } from './base.ts'
import type {
  NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'
import { TransportProperty } from './TransportConstructor.ts'

type TransportRequestArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  parameters: OperationParameters
}

/**
 * The call that sends the request of an operation. Each argument names
 * its parameter of the hand-written `Transport::request`, and an operation
 * writes only the ones it has.
 *
 * ```php
 * $this->transport->request(
 *     method: 'POST',
 *     path: Transport::expandPath('pets/%s/toys', $petId),
 *     query: [
 *         'limit' => $limit,
 *     ],
 *     headers: [
 *         'X-Request-Id' => $xRequestId,
 *     ],
 *     body: $body,
 *     contentType: 'application/json',
 * )
 * ```
 */
export class TransportRequest extends PhpSnippet {
  call: PhpCall

  constructor(
    { context, destinationPath, operation, parameters }: TransportRequestArgs,
  ) {
    super({ context })

    this.call = new PhpCall({
      callee: new TransportMethod(),
      arguments: [
        new PhpNamedArgument({
          name: 'method',
          value: toStringLiteral(operation.method.toUpperCase()),
        }),
        new PhpNamedArgument({
          name: 'path',
          value: new RequestPath({
            context,
            destinationPath,
            operation,
            parameters: parameters.path,
          }),
        }),
        parameters.query.length === 0 ? undefined : new PhpNamedArgument({
          name: 'query',
          value: new RequestValues(parameters.query),
        }),
        parameters.header.length === 0 ? undefined : new PhpNamedArgument({
          name: 'headers',
          value: new RequestValues(parameters.header),
        }),
        operation.toRequestBody(() =>
          new PhpNamedArgument({
            name: 'body',
            value: new PhpVariable(BODY_NAME),
          })
        ),
        operation.toRequestBody(({ contentType }) =>
          new PhpNamedArgument({
            name: 'contentType',
            value: toStringLiteral(contentType),
          })
        ),
      ],
    })
  }

  override toString(): string {
    return `${this.call}`
  }
}

/** The method of the transport that sends a request: `$this->transport->request`. */
class TransportMethod {
  transport: TransportProperty

  constructor() {
    this.transport = new TransportProperty()
  }

  toString(): string {
    return `${this.transport}->request`
  }
}

type RequestPathArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  parameters: NamedParameter[]
}

/**
 * The path of a request, below the base URI of the Guzzle client.
 *
 * A path with no parameters is a string. A path with parameters goes
 * through the hand-written `Transport::expandPath`, which escapes each
 * value and refuses one that a server could read as another path.
 */
class RequestPath {
  path: PathLiteral | PathExpansion

  constructor(
    { context, destinationPath, operation, parameters }: RequestPathArgs,
  ) {
    const format = new PhpPathFormat(operation.path)

    this.path = format.placeholders.length === 0
      ? new PathLiteral(format)
      : new PathExpansion({ context, destinationPath, format, parameters })
  }

  toString(): string {
    return `${this.path}`
  }
}

/**
 * A path with no parameters, with no leading slash: `'pets'`. It is not a
 * format, so it is written as it is read.
 */
class PathLiteral {
  path: string

  constructor(format: PhpPathFormat) {
    this.path = format.path.replace(/^\/+/, '')
  }

  toString(): string {
    return toStringLiteral(this.path)
  }
}

type PathExpansionArgs = {
  context: GenerateContextType
  destinationPath: string
  format: PhpPathFormat
  parameters: NamedParameter[]
}

/** A path with parameters: `Transport::expandPath('pets/%s', $petId)`. */
class PathExpansion extends PhpSnippet {
  arguments: PhpList

  constructor(
    { context, destinationPath, format, parameters }: PathExpansionArgs,
  ) {
    super({ context })

    // The name on the wire is in the path, and the PHP name is the argument.
    const names = new Map(
      parameters.map(({ parameter, name }) => [parameter.name, name]),
    )

    this.arguments = PhpList.toArguments([
      format,
      ...format.placeholders.map((placeholder) =>
        new PhpVariable(names.get(placeholder) ?? placeholder)
      ),
    ])

    this.register({
      imports: [{ name: TRANSPORT_NAME, path: TRANSPORT_PATH }],
      destinationPath,
    })
  }

  override toString(): string {
    return `${TRANSPORT_NAME}::expandPath(${this.arguments})`
  }
}

/**
 * The query parameters or the headers of a request, by their name on the
 * wire. The transport leaves out each one that is `null`.
 *
 * ```php
 * [
 *     'X-Request-Id' => $xRequestId,
 * ]
 * ```
 */
class RequestValues {
  entries: PhpArray

  constructor(parameters: NamedParameter[]) {
    this.entries = new PhpArray(
      parameters.map(({ parameter, name }) =>
        new PhpArrayEntry({
          key: parameter.name,
          value: new PhpVariable(name),
        })
      ),
    )
  }

  toString(): string {
    return `${this.entries}`
  }
}
