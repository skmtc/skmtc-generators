import { Present } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { OasOperation } from '@skmtc/core/OasOperation'
import {
  SwiftArgument,
  SwiftCall,
  SwiftChain,
} from '@skmtc/lang-swift/SwiftCall'
import { SwiftIndented } from '@skmtc/lang-swift/SwiftIndented'
import { SwiftStringLiteral } from '@skmtc/lang-swift/SwiftStringLiteral'
import {
  CLIENT_PROPERTY,
  METHOD_LABEL,
  PATH_LABEL,
  REQUEST,
  SEND,
} from './base.ts'

type SendStatementArgs = {
  operation: OasOperation
  /** The calls that add the parameters and the body to the request. */
  steps: Stringable[]
}

/**
 * The one statement of a method: the request, with each parameter and
 * the body, goes to the hand-written `send` of the client. `send` reads
 * the JSON of the response as the result of the method, or reads nothing
 * for a method with no result.
 *
 * ```swift
 * try await client.send(
 *     APIRequest(method: "GET", path: "/pets/{petId}")
 *         .path("petId", petId)
 * )
 * ```
 *
 * The request has the method and the path as the document writes them.
 * A `path` step puts a value in the place of each `{name}`.
 */
export class SendStatement {
  request: SwiftIndented

  constructor({ operation, steps }: SendStatementArgs) {
    this.request = new SwiftIndented(
      new SwiftChain({
        receiver: new SwiftCall({
          callee: REQUEST,
          arguments: [
            new SwiftArgument({
              label: new Present(METHOD_LABEL),
              value: new SwiftStringLiteral(operation.method.toUpperCase()),
            }),
            new SwiftArgument({
              label: new Present(PATH_LABEL),
              value: new SwiftStringLiteral(operation.path),
            }),
          ],
        }),
        calls: steps,
      }),
    )
  }

  toString(): string {
    return `try await ${CLIENT_PROPERTY}.${SEND}(
${this.request}
)`
  }
}
