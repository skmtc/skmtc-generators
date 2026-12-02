import type { Stringable } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import {
  SwiftArgument,
  SwiftCall,
  SwiftChain,
} from '@skmtc/lang-swift/SwiftCall'
import { SwiftIndented } from '@skmtc/lang-swift/SwiftIndented'
import type { SwiftListItem } from '@skmtc/lang-swift/SwiftList'
import { toStringLiteral } from '@skmtc/lang-swift/toStringLiteral'
import { BODY, REQUEST } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

type SendStatementArgs = {
  request: NewRequest
  /** The calls that add the parameters and the body to the request. */
  steps: SwiftListItem<Stringable>[]
}

/**
 * The one statement of a method: the request, with each parameter and
 * the body, goes to the hand-written `send` of the client. `send` reads
 * the JSON of the response as the result of the method, or reads nothing
 * for a method with no result.
 *
 * ```swift
 * try await client.send(
 *     APIRequest(method: "GET", path: "/pets")
 *         .query("limit", limit)
 * )
 * ```
 */
export class SendStatement {
  request: SwiftIndented

  constructor({ request, steps }: SendStatementArgs) {
    this.request = new SwiftIndented(
      new SwiftChain({ receiver: request, calls: steps }),
    )
  }

  toString(): string {
    return `try await client.send(
${this.request}
)`
  }
}

/**
 * The request of an operation, with the method and the path as the
 * document writes them: `APIRequest(method: "GET", path: "/pets/{petId}")`.
 * A `path` step puts a value in the place of each `{name}`.
 */
export class NewRequest {
  call: SwiftCall

  constructor(operation: OasOperation) {
    this.call = new SwiftCall({
      callee: REQUEST,
      arguments: [
        new SwiftArgument({
          label: 'method',
          value: toStringLiteral(operation.method.toUpperCase()),
        }),
        new SwiftArgument({
          label: 'path',
          value: toStringLiteral(operation.path),
        }),
      ],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

type ParameterStepArgs = {
  /** Where the parameter is in the request, which is the name of the hand-written function. */
  place: 'path' | 'query' | 'header'
  named: NamedParameter
}

/**
 * One parameter of the request, by its name on the wire:
 * `path("petId", petId)`, `query("limit", limit)`,
 * `header("X-Request-Id", xRequestId)`. The hand-written function writes
 * the text of the value, and sets nothing for a value that is `nil`.
 */
export class ParameterStep {
  call: SwiftCall

  constructor({ place, named }: ParameterStepArgs) {
    this.call = new SwiftCall({
      callee: place,
      arguments: [toStringLiteral(named.parameter.name), named.name],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

type BodyStepArgs = {
  contentType: string
}

/**
 * The JSON body of the request: `body(body)`. A body of another JSON
 * media type than `application/json` names its type:
 * `body(body, contentType: "application/merge-patch+json")`.
 */
export class BodyStep {
  call: SwiftCall

  constructor({ contentType }: BodyStepArgs) {
    this.call = new SwiftCall({
      callee: 'body',
      arguments: [
        BODY,
        contentType === 'application/json' ? undefined : new SwiftArgument({
          label: 'contentType',
          value: toStringLiteral(contentType),
        }),
      ],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}
