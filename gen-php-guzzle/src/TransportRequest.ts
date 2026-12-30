import { nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { PhpPropertyAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpArray, PhpArrayEntry } from '@skmtc/lang-php/PhpArray'
import {
  PhpMethodCall,
  PhpNamedArgument,
  PhpStaticCall,
} from '@skmtc/lang-php/PhpCall'
import { PhpPathFormat, PhpPathLiteral } from '@skmtc/lang-php/PhpPathFormat'
import { PhpString } from '@skmtc/lang-php/PhpString'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import {
  BODY_NAME,
  EXPAND_PATH_METHOD,
  REQUEST_ARGUMENTS,
  REQUEST_METHOD,
  TRANSPORT_NAME,
  TRANSPORT_PROPERTY,
} from './base.ts'
import type {
  NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'

type TransportRequestArgs = {
  operation: OasOperation
  parameters: OperationParameters
}

/**
 * The call that sends the request of an operation. Each argument names
 * its parameter of the hand-written `ApiTransport::request`, and an
 * operation writes only the ones it has.
 *
 * ```php
 * $this->transport->request(
 *     method: 'POST',
 *     path: ApiTransport::expandPath('pets/%s/toys', $petId),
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
export class TransportRequest extends PhpMethodCall {
  constructor({ operation, parameters }: TransportRequestArgs) {
    super({
      object: new PhpPropertyAccess({ name: TRANSPORT_PROPERTY }),
      method: REQUEST_METHOD,
      lines: true,
      arguments: [
        new PhpNamedArgument({
          name: REQUEST_ARGUMENTS.method,
          value: new PhpString(operation.method.toUpperCase()),
        }),
        new PhpNamedArgument({
          name: REQUEST_ARGUMENTS.path,
          value: new RequestPath({ operation, parameters: parameters.path }),
        }),
        parameters.query.length === 0 ? nothing : new PhpNamedArgument({
          name: REQUEST_ARGUMENTS.query,
          value: new RequestValues(parameters.query),
        }),
        parameters.header.length === 0 ? nothing : new PhpNamedArgument({
          name: REQUEST_ARGUMENTS.headers,
          value: new RequestValues(parameters.header),
        }),
        operation.toRequestBody(() =>
          new PhpNamedArgument({
            name: REQUEST_ARGUMENTS.body,
            value: new PhpVariable(BODY_NAME),
          })
        ),
        operation.toRequestBody(({ contentType }) =>
          new PhpNamedArgument({
            name: REQUEST_ARGUMENTS.contentType,
            value: new PhpString(contentType),
          })
        ),
      ],
    })
  }
}

type RequestPathArgs = {
  operation: OasOperation
  parameters: NamedParameter[]
}

/**
 * The path of a request, below the base URI of the Guzzle client.
 *
 * A path with no parameters is a string: `'pets'`. A path with parameters
 * goes through the hand-written `ApiTransport::expandPath`, which escapes
 * each value and refuses one that a server could read as another path:
 * `ApiTransport::expandPath('pets/%s', $petId)`. The service registers the
 * import of the transport, which its constructor names too.
 */
class RequestPath {
  path: PhpPathLiteral | PhpStaticCall

  constructor({ operation, parameters }: RequestPathArgs) {
    const format = new PhpPathFormat(operation.path)

    // The name on the wire is in the path, and the PHP name is the argument.
    const names = new Map(
      parameters.map(({ parameter, name }) => [parameter.name, name]),
    )

    this.path = format.placeholders.length === 0
      ? new PhpPathLiteral(format)
      : new PhpStaticCall({
        className: TRANSPORT_NAME,
        method: EXPAND_PATH_METHOD,
        arguments: [
          format,
          ...format.placeholders.map((placeholder) =>
            new PhpVariable(names.get(placeholder) ?? placeholder)
          ),
        ],
      })
  }

  toString(): string {
    return `${this.path}`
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
class RequestValues extends PhpArray {
  constructor(parameters: NamedParameter[]) {
    super(
      parameters.map(({ parameter, name }) =>
        new PhpArrayEntry({
          key: parameter.name,
          value: new PhpVariable(name),
        })
      ),
    )
  }
}
